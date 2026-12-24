package br.sistemalojaroupas.dashboard;

import br.sistemalojaroupas.catalog.Garment;
import br.sistemalojaroupas.product.ProductRepository;
import br.sistemalojaroupas.product.ProductView;
import br.sistemalojaroupas.sale.PaymentMethod;
import br.sistemalojaroupas.sale.Sale;
import br.sistemalojaroupas.sale.SaleItem;
import br.sistemalojaroupas.sale.SaleRepository;
import br.sistemalojaroupas.settings.StoreSettingsRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Indicadores do período, sempre comparados com o período anterior de mesmo tamanho. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private final SaleRepository sales;
    private final ProductRepository products;
    private final StoreSettingsRepository settings;

    public record Kpi(BigDecimal current, BigDecimal previous) {}

    public record Day(LocalDate date, BigDecimal revenue, LocalDate previousDate, BigDecimal previous, int sales) {}

    public record Slice(String name, BigDecimal revenue, long count) {}

    public record TopProduct(Long productId, String description, Garment garment, String colorHex, int units,
                             BigDecimal revenue) {}

    public record HeatCell(int weekday, int hour, int sales, BigDecimal revenue) {}

    /** {@code projection}: ritmo diário do mês estendido até o último dia. */
    public record Goal(BigDecimal target, BigDecimal current, BigDecimal projection, int daysLeft) {}

    public record Dashboard(String storeName, int days, Kpi revenue, Kpi profit, Kpi salesCount, Kpi averageTicket,
                            List<Day> series, List<Slice> categories, List<Slice> payments, List<Slice> sellers,
                            List<TopProduct> topProducts, List<HeatCell> heatmap, List<ProductView> lowStock,
                            Goal goal) {}

    public Dashboard build(int days) {
        LocalDate today = LocalDate.now();
        LocalDate start = today.minusDays(days - 1L);
        LocalDate previousStart = start.minusDays(days);

        Map<Boolean, List<Sale>> split = sales.completedSince(previousStart.atStartOfDay()).stream()
                .collect(Collectors.partitioningBy(s -> !s.getMoment().toLocalDate().isBefore(start)));
        List<Sale> current = split.get(true);
        List<Sale> previous = split.get(false);

        return new Dashboard(settings.current().getStoreName(), days,
                new Kpi(revenue(current), revenue(previous)),
                new Kpi(profit(current), profit(previous)),
                new Kpi(BigDecimal.valueOf(current.size()), BigDecimal.valueOf(previous.size())),
                new Kpi(ticket(current), ticket(previous)),
                series(current, previous, start, days),
                categories(current),
                payments(current),
                slices(current.stream().collect(Collectors.groupingBy(Sale::getSellerName))),
                topProducts(current),
                heatmap(current),
                products.findLowStock().stream().limit(8).map(p -> ProductView.of(p, false)).toList(),
                goal(today));
    }

    private static BigDecimal revenue(List<Sale> list) {
        return list.stream().map(Sale::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal profit(List<Sale> list) {
        return list.stream().map(s -> s.getTotal().subtract(s.cost())).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal ticket(List<Sale> list) {
        return list.isEmpty() ? BigDecimal.ZERO
                : revenue(list).divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
    }

    private static List<Day> series(List<Sale> current, List<Sale> previous, LocalDate start, int days) {
        Map<LocalDate, List<Sale>> now = byDay(current);
        Map<LocalDate, List<Sale>> before = byDay(previous);
        List<Day> series = new ArrayList<>(days);
        for (int i = 0; i < days; i++) {
            LocalDate date = start.plusDays(i);
            LocalDate previousDate = date.minusDays(days);
            List<Sale> daySales = now.getOrDefault(date, List.of());
            series.add(new Day(date, revenue(daySales), previousDate,
                    revenue(before.getOrDefault(previousDate, List.of())), daySales.size()));
        }
        return series;
    }

    private static Map<LocalDate, List<Sale>> byDay(List<Sale> list) {
        return list.stream().collect(Collectors.groupingBy(s -> s.getMoment().toLocalDate()));
    }

    /** Receita do item já com a parte dele no desconto da venda, para a soma bater com o faturamento. */
    private static BigDecimal netRevenue(Sale sale, SaleItem item) {
        if (sale.getDiscount().signum() == 0) return item.subtotal();
        return item.subtotal().multiply(sale.getTotal()).divide(sale.getSubtotal(), 2, RoundingMode.HALF_UP);
    }

    private static List<Slice> categories(List<Sale> list) {
        Map<String, BigDecimal> revenue = new HashMap<>();
        Map<String, Long> units = new HashMap<>();
        list.forEach(s -> s.getItems().forEach(i -> {
            revenue.merge(i.getCategoryName(), netRevenue(s, i), BigDecimal::add);
            units.merge(i.getCategoryName(), (long) i.getQuantity(), Long::sum);
        }));
        return revenue.entrySet().stream()
                .map(e -> new Slice(e.getKey(), e.getValue(), units.get(e.getKey())))
                .sorted(Comparator.comparing(Slice::revenue).reversed()).toList();
    }

    private static List<Slice> payments(List<Sale> list) {
        return slices(list.stream().collect(Collectors.groupingBy(s -> s.getPayment().getLabel())));
    }

    private static List<Slice> slices(Map<String, List<Sale>> groups) {
        return groups.entrySet().stream()
                .map(e -> new Slice(e.getKey(), revenue(e.getValue()), e.getValue().size()))
                .sorted(Comparator.comparing(Slice::revenue).reversed()).toList();
    }

    private static List<TopProduct> topProducts(List<Sale> list) {
        Map<Long, TopProduct> top = new HashMap<>();
        list.forEach(s -> s.getItems().forEach(i -> top.merge(i.getProductId(),
                new TopProduct(i.getProductId(), i.getDescription(), i.getGarment(), i.getColorHex(),
                        i.getQuantity(), netRevenue(s, i)),
                (a, b) -> new TopProduct(b.productId(), b.description(), b.garment(), b.colorHex(),
                        a.units() + b.units(), a.revenue().add(b.revenue())))));
        return top.values().stream().sorted(Comparator.comparing(TopProduct::units)
                .thenComparing(TopProduct::revenue).reversed()).limit(5).toList();
    }

    private static List<HeatCell> heatmap(List<Sale> list) {
        return list.stream()
                .collect(Collectors.groupingBy(s -> s.getMoment().getDayOfWeek().getValue() * 100
                        + s.getMoment().getHour(), TreeMap::new, Collectors.toList()))
                .entrySet().stream()
                .map(e -> new HeatCell(e.getKey() / 100, e.getKey() % 100, e.getValue().size(), revenue(e.getValue())))
                .toList();
    }

    private Goal goal(LocalDate today) {
        BigDecimal month = sales.revenueSince(today.withDayOfMonth(1).atStartOfDay());
        BigDecimal projection = month.multiply(BigDecimal.valueOf(today.lengthOfMonth()))
                .divide(BigDecimal.valueOf(today.getDayOfMonth()), 2, RoundingMode.HALF_UP);
        return new Goal(settings.current().getMonthlyGoal(), month, projection,
                today.lengthOfMonth() - today.getDayOfMonth());
    }
}
