package br.sistemalojaroupas.sale;

import static br.sistemalojaroupas.common.BusinessException.*;

import br.sistemalojaroupas.activity.Activity.Kind;
import br.sistemalojaroupas.activity.ActivityService;
import br.sistemalojaroupas.auth.AccessService;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.common.Text;
import br.sistemalojaroupas.coupon.Coupon;
import br.sistemalojaroupas.coupon.CouponRepository;
import br.sistemalojaroupas.customer.CustomerRepository;
import br.sistemalojaroupas.product.Product;
import br.sistemalojaroupas.product.StockMovement.Type;
import br.sistemalojaroupas.product.StockService;
import br.sistemalojaroupas.settings.StoreSettingsRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class SaleService {

    static final int MAX_INSTALLMENTS = 12;

    private final SaleRepository sales;
    private final StockService stock;
    private final CustomerRepository customers;
    private final CouponRepository coupons;
    private final StoreSettingsRepository settings;
    private final AccessService access;
    private final ActivityService activities;

    public record ItemForm(@NotNull Long productId,
                           @Positive(message = "Quantidade inválida") @Max(value = 9999, message = "Quantidade inválida") int quantity) {
    }

    /**
     * @param expectedTotal total mostrado no caixa; se o preço mudou nesse meio tempo, a venda é recusada
     * @param cashAmount    parte em dinheiro, só no pagamento misto
     * @param cashReceived  valor entregue pelo cliente em dinheiro
     */
    public record SaleForm(
            @NotEmpty(message = "Adicione pelo menos um produto") @Size(max = 200) List<@Valid @NotNull ItemForm> items,
            Long customerId,
            @NotNull(message = "Escolha a forma de pagamento") PaymentMethod payment,
            Integer installments,
            String couponCode,
            @Digits(integer = 9, fraction = 2) BigDecimal expectedTotal,
            @Digits(integer = 9, fraction = 2) BigDecimal cashAmount,
            @Digits(integer = 9, fraction = 2) BigDecimal cashReceived) {
    }

    public record Filter(String q, LocalDate from, LocalDate to, PaymentMethod payment, Sale.Status status) {
    }

    public SaleView create(SaleForm form) {
        // O mesmo produto pode vir em mais de uma linha: soma antes de conferir o estoque.
        Map<Long, Integer> quantities = new LinkedHashMap<>();
        form.items().forEach(i -> quantities.merge(i.productId(), i.quantity(), Integer::sum));

        Map<Long, Product> products = stock.lock(quantities.keySet());
        Sale sale = new Sale();
        sale.setSellerName(access.current().displayName());
        quantities.forEach((id, quantity) -> {
            Product product = products.get(id);
            if (product == null || !product.isActive()) throw notFound("Um dos produtos não está mais à venda.");
            sale.getItems().add(new SaleItem(product, quantity));
        });

        BigDecimal subtotal = sale.getItems().stream().map(SaleItem::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        sale.setSubtotal(subtotal);
        if (Text.hasText(form.couponCode())) {
            Coupon coupon = coupons.lockByCode(form.couponCode().trim().toUpperCase(Locale.ROOT))
                    .orElseThrow(() -> notFound("Cupom não encontrado."));
            sale.setDiscount(coupon.discountFor(subtotal));
            sale.setCouponCode(coupon.getCode());
            coupon.use();
        }
        sale.setTotal(subtotal.subtract(sale.getDiscount()));
        if (form.expectedTotal() != null && form.expectedTotal().compareTo(sale.getTotal()) != 0) {
            throw conflict("O preço de um produto mudou. Confira o carrinho antes de finalizar.");
        }
        applyPayment(sale, form);

        if (form.customerId() != null) {
            sale.linkCustomer(customers.findById(form.customerId())
                    .orElseThrow(() -> notFound("Cliente não encontrado.")));
        }

        sales.saveAndFlush(sale);
        quantities.forEach((id, quantity) -> stock.move(products.get(id), Type.SALE, -quantity,
                "Venda nº " + sale.getId(), sale.getSellerName()));
        activities.record(Kind.SALE_CREATED, "%s vendeu %s (%s)".formatted(sale.getSellerName(),
                brl(sale.getTotal()), sale.getPayment().getLabel()), sale.getId());
        announceGoal(sale);
        return SaleView.of(sale);
    }

    /** Cancela sem apagar: a venda sai dos indicadores, as peças voltam ao estoque e o cupom é devolvido. */
    public SaleView cancel(Long id, String reason) {
        Sale sale = sales.lockById(id).orElseThrow(() -> notFound("Venda não encontrada."));
        if (sale.getStatus() == Sale.Status.CANCELLED) throw conflict("Esta venda já foi cancelada.");

        sale.setStatus(Sale.Status.CANCELLED);
        sale.setCancelledAt(LocalDateTime.now());
        sale.setCancelReason(reason.trim());

        String user = access.current().displayName();
        Map<Long, Product> products = stock.lock(sale.getItems().stream().map(SaleItem::getProductId).toList());
        sale.getItems().forEach(i -> {
            Product product = products.get(i.getProductId());
            if (product != null) {
                stock.move(product, Type.SALE_CANCELLED, i.getQuantity(), "Cancelamento da venda nº " + id, user);
            }
        });
        if (sale.getCouponCode() != null) coupons.lockByCode(sale.getCouponCode()).ifPresent(Coupon::giveBack);
        activities.record(Kind.SALE_CANCELLED, "%s cancelou a venda nº %d, de %s"
                .formatted(user, id, brl(sale.getTotal())), id);
        return SaleView.of(sale);
    }

    @Transactional(readOnly = true)
    public SaleView get(Long id) {
        return sales.findById(id).map(SaleView::of).orElseThrow(() -> notFound("Venda não encontrada."));
    }

    @Transactional(readOnly = true)
    public PageResponse<SaleView> search(Filter filter, int page, int size) {
        return PageResponse.of(sales.findAll(matching(filter), PageResponse.request(page, size, newestFirst())),
                SaleView::of);
    }

    @Transactional(readOnly = true)
    public List<SaleView> export(Filter filter) {
        return sales.findAll(matching(filter), newestFirst()).stream().map(SaleView::of).toList();
    }

    private static void applyPayment(Sale sale, SaleForm form) {
        PaymentMethod method = form.payment();
        BigDecimal total = sale.getTotal();
        sale.setPayment(method);

        if (method == PaymentMethod.CREDIT || method == PaymentMethod.MONEY_CREDIT) {
            int installments = form.installments() == null ? 1 : form.installments();
            if (installments < 1 || installments > MAX_INSTALLMENTS) {
                throw invalid("O crédito aceita de 1 a %d parcelas.".formatted(MAX_INSTALLMENTS));
            }
            sale.setInstallments(installments);
        }
        if (method == PaymentMethod.MONEY) {
            sale.setCashAmount(total);
        } else if (method == PaymentMethod.MONEY_CREDIT) {
            BigDecimal cash = form.cashAmount();
            if (cash == null || cash.signum() <= 0 || cash.compareTo(total) >= 0) {
                throw invalid("A parte em dinheiro precisa ser maior que zero e menor que o total.");
            }
            sale.setCashAmount(cash);
        }
        if (sale.getCashAmount() != null) {
            BigDecimal received = form.cashReceived() == null ? sale.getCashAmount() : form.cashReceived();
            if (received.compareTo(sale.getCashAmount()) < 0) {
                throw invalid("O valor recebido é menor que o valor cobrado em dinheiro.");
            }
            sale.setCashReceived(received);
        }
    }

    /** Avisa uma única vez, na venda que faz o mês cruzar a meta. */
    private void announceGoal(Sale sale) {
        BigDecimal goal = settings.current().getMonthlyGoal();
        BigDecimal month = sales.revenueSince(LocalDate.now().withDayOfMonth(1).atStartOfDay());
        if (month.compareTo(goal) >= 0 && month.subtract(sale.getTotal()).compareTo(goal) < 0) {
            activities.record(Kind.GOAL_REACHED, "Meta do mês batida: " + brl(month) + " em vendas", null);
        }
    }

    private static String brl(BigDecimal value) {
        return String.format(Locale.of("pt", "BR"), "R$ %,.2f", value);
    }

    private static Sort newestFirst() {
        return Sort.by("moment").descending().and(Sort.by("id").descending());
    }

    private static Specification<Sale> matching(Filter f) {
        return (root, query, cb) -> {
            List<Predicate> all = new ArrayList<>();
            if (Text.hasText(f.q())) {
                Predicate byName = cb.like(root.get("customerSearch"), Text.contains(f.q()), '\\');
                String code = f.q().trim().replace("#", "");
                all.add(code.matches("\\d{1,15}")
                        ? cb.or(byName, cb.equal(root.get("id"), Long.valueOf(code))) : byName);
            }
            if (f.from() != null) all.add(cb.greaterThanOrEqualTo(root.get("moment"), f.from().atStartOfDay()));
            if (f.to() != null) all.add(cb.lessThan(root.get("moment"), f.to().plusDays(1).atStartOfDay()));
            if (f.payment() != null) all.add(cb.equal(root.get("payment"), f.payment()));
            if (f.status() != null) all.add(cb.equal(root.get("status"), f.status()));
            return cb.and(all.toArray(Predicate[]::new));
        };
    }
}
