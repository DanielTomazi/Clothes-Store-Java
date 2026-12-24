package br.sistemalojaroupas.config;

import br.sistemalojaroupas.auth.UserAccount;
import br.sistemalojaroupas.auth.UserAccountRepository;
import br.sistemalojaroupas.catalog.*;
import br.sistemalojaroupas.common.CpfValidator;
import br.sistemalojaroupas.coupon.Coupon;
import br.sistemalojaroupas.coupon.CouponRepository;
import br.sistemalojaroupas.customer.Customer;
import br.sistemalojaroupas.customer.CustomerRepository;
import br.sistemalojaroupas.employee.*;
import br.sistemalojaroupas.product.Product;
import br.sistemalojaroupas.product.ProductRepository;
import br.sistemalojaroupas.product.StockMovement.Type;
import br.sistemalojaroupas.product.StockService;
import br.sistemalojaroupas.sale.PaymentMethod;
import br.sistemalojaroupas.sale.Sale;
import br.sistemalojaroupas.sale.SaleItem;
import br.sistemalojaroupas.sale.SaleRepository;
import br.sistemalojaroupas.settings.StoreSettings;
import br.sistemalojaroupas.settings.StoreSettingsRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Dados fictícios. A semente fixa faz toda instalação gerar a mesma loja. */
@Component
@RequiredArgsConstructor
class DemoData {

    private static final int DAYS = 190;

    private final BrandRepository brands;
    private final ColorRepository colors;
    private final CategoryRepository categories;
    private final SizeChartRepository sizeCharts;
    private final ProductRepository products;
    private final StockService stock;
    private final CustomerRepository customers;
    private final OfficeRepository offices;
    private final EmployeeRepository employees;
    private final UserAccountRepository users;
    private final CouponRepository coupons;
    private final SaleRepository sales;
    private final StoreSettingsRepository settings;
    private final PasswordEncoder encoder;

    private final Random random = new Random(42);

    void load() {
        StoreSettings store = new StoreSettings();
        store.setMonthlyGoal(new BigDecimal("45000.00"));
        settings.save(store);
        List<Product> catalog = createProducts();
        List<Customer> people = createCustomers();
        List<Employee> team = createTeam();
        createSales(catalog, people, team, createCoupons());
    }

    private List<Product> createProducts() {
        Map<String, SizeChart> charts = sizeCharts.findAll().stream()
                .collect(Collectors.toMap(SizeChart::getName, Function.identity()));
        Map<String, Category> cat = new HashMap<>();
        Object[][] categoryRows = {
            {"Camisetas", Garment.TSHIRT, "Letras"}, {"Camisas", Garment.SHIRT, "Letras"},
            {"Calças", Garment.PANTS, "Numérica"}, {"Bermudas", Garment.SHORTS, "Numérica"},
            {"Vestidos", Garment.DRESS, "Letras"}, {"Saias", Garment.SKIRT, "Letras"},
            {"Jaquetas", Garment.JACKET, "Letras"}, {"Moletons", Garment.HOODIE, "Letras"},
            {"Tênis", Garment.SHOES, "Calçados"}, {"Bolsas", Garment.BAG, "Tamanho único"},
            {"Bonés", Garment.CAP, "Tamanho único"}};
        for (Object[] r : categoryRows) {
            cat.put((String) r[0], categories.save(new Category((String) r[0], (Garment) r[1], charts.get(r[2]))));
        }

        Map<String, Color> col = new HashMap<>();
        String[][] colorRows = {{"Preto", "#23212b"}, {"Branco", "#f3f1ec"}, {"Azul-marinho", "#26365f"},
            {"Índigo", "#4c6a9c"}, {"Terracota", "#b9583a"}, {"Verde-oliva", "#6d7444"}, {"Areia", "#d3bd97"},
            {"Vinho", "#742b40"}, {"Mostarda", "#d59a2b"}, {"Rosa-antigo", "#d3929a"}, {"Cinza", "#8f919b"}};
        for (String[] r : colorRows) col.put(r[0], colors.save(new Color(r[0], r[1])));

        Map<String, Brand> brand = new HashMap<>();
        for (String name : List.of("Aroeira", "Linha Norte", "Ateliê Sete", "Costura Viva", "Maré Alta")) {
            brand.put(name, brands.save(new Brand(name)));
        }

        Object[][] rows = {
            {"Camiseta algodão pima", "Camisetas", "Aroeira", "Branco", "M", 28.0, 79.9, 34},
            {"Camiseta algodão pima", "Camisetas", "Aroeira", "Preto", "G", 28.0, 79.9, 21},
            {"Camiseta listrada marinheira", "Camisetas", "Maré Alta", "Azul-marinho", "P", 31.5, 89.9, 12},
            {"Camiseta oversized", "Camisetas", "Linha Norte", "Terracota", "GG", 36.0, 99.9, 3},
            {"Regata canelada", "Camisetas", "Costura Viva", "Rosa-antigo", "P", 19.9, 54.9, 26},
            {"Camisa de linho", "Camisas", "Ateliê Sete", "Areia", "M", 74.0, 189.9, 9},
            {"Camisa social slim", "Camisas", "Aroeira", "Branco", "G", 62.0, 159.9, 15},
            {"Camisa xadrez flanelada", "Camisas", "Linha Norte", "Vinho", "G", 58.0, 149.9, 0},
            {"Calça jeans reta", "Calças", "Linha Norte", "Índigo", "42", 71.0, 179.9, 18},
            {"Calça jeans skinny", "Calças", "Linha Norte", "Preto", "38", 69.0, 169.9, 11},
            {"Calça de alfaiataria", "Calças", "Ateliê Sete", "Cinza", "40", 88.0, 229.9, 7},
            {"Calça cargo", "Calças", "Aroeira", "Verde-oliva", "44", 79.0, 199.9, 4},
            {"Bermuda de sarja", "Bermudas", "Maré Alta", "Areia", "42", 45.0, 119.9, 16},
            {"Bermuda jeans", "Bermudas", "Linha Norte", "Índigo", "40", 48.0, 129.9, 10},
            {"Vestido midi floral", "Vestidos", "Costura Viva", "Vinho", "M", 82.0, 219.9, 8},
            {"Vestido tubinho", "Vestidos", "Ateliê Sete", "Preto", "P", 90.0, 239.9, 5},
            {"Vestido de malha", "Vestidos", "Costura Viva", "Mostarda", "G", 61.0, 159.9, 13},
            {"Saia plissada", "Saias", "Costura Viva", "Rosa-antigo", "M", 52.0, 139.9, 14},
            {"Saia jeans", "Saias", "Linha Norte", "Índigo", "P", 47.0, 124.9, 2},
            {"Jaqueta jeans", "Jaquetas", "Linha Norte", "Índigo", "G", 112.0, 289.9, 6},
            {"Jaqueta corta-vento", "Jaquetas", "Maré Alta", "Azul-marinho", "M", 98.0, 249.9, 9},
            {"Jaqueta bomber", "Jaquetas", "Aroeira", "Verde-oliva", "GG", 124.0, 319.9, 5},
            {"Moletom com capuz", "Moletons", "Aroeira", "Cinza", "M", 76.0, 189.9, 19},
            {"Moletom com capuz", "Moletons", "Aroeira", "Mostarda", "G", 76.0, 189.9, 8},
            {"Tênis casual de lona", "Tênis", "Maré Alta", "Branco", "39", 86.0, 219.9, 12},
            {"Tênis de corrida", "Tênis", "Maré Alta", "Terracota", "41", 134.0, 349.9, 3},
            {"Bolsa tote de lona", "Bolsas", "Ateliê Sete", "Areia", "U", 44.0, 119.9, 17},
            {"Bolsa transversal", "Bolsas", "Ateliê Sete", "Vinho", "U", 66.0, 169.9, 7},
            {"Boné aba curva", "Bonés", "Aroeira", "Azul-marinho", "U", 24.0, 69.9, 22},
            {"Boné dad hat", "Bonés", "Costura Viva", "Areia", "U", 22.0, 64.9, 11}};
        List<Product> all = new ArrayList<>();
        for (Object[] r : rows) {
            Product p = new Product();
            p.setDescription((String) r[0]);
            p.setCategory(cat.get(r[1]));
            p.setBrand(brand.get(r[2]));
            p.setColor(col.get(r[3]));
            p.setSize((String) r[4]);
            p.setCostPrice(money((double) r[5]));
            p.setSalePrice(money((double) r[6]));
            p.setMinQuantity(4);
            p.setCreatedAt(LocalDateTime.now().minusDays(DAYS));
            products.save(p);
            if ((int) r[7] > 0) stock.move(p, Type.ENTRY, (int) r[7], "Estoque inicial", "Administrador");
            all.add(p);
        }
        return all;
    }

    private List<Customer> createCustomers() {
        List<String> names = List.of("Ana Beatriz Moura", "Bruno Carvalho", "Camila Freitas", "Diego Santana",
                "Elisa Nogueira", "Felipe Rocha", "Gabriela Teixeira", "Henrique Lopes", "Isabela Martins",
                "João Pedro Alves", "Karina Duarte", "Lucas Ferreira", "Mariana Costa", "Nicolas Ribeiro",
                "Olívia Barros", "Paulo Mendes", "Quésia Ramos", "Rafael Pinto", "Sofia Cardoso", "Thiago Araújo",
                "Úrsula Batista", "Vinícius Melo", "Yasmin Correia", "Wesley Cunha");
        List<Customer> all = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            Customer c = new Customer();
            c.setName(names.get(i));
            c.setCpf(fakeCpf(100 + i));
            c.setEmail(email(names.get(i)));
            c.setPhone("1190000%04d".formatted(1000 + i));
            c.setCreatedAt(LocalDateTime.now().minusDays(random.nextInt(DAYS)));
            all.add(customers.save(c));
        }
        return all;
    }

    private List<Employee> createTeam() {
        Office manager = offices.save(new Office("Gerente", EnumSet.allOf(Permission.class)));
        Office cashier = offices.save(new Office("Vendas", EnumSet.of(Permission.SALE, Permission.CUSTOMER)));
        Office stockist = offices.save(new Office("Estoque", EnumSet.of(Permission.PRODUCT)));
        return List.of(
                employee("Helena Prado", 1, manager, 5200, 3),
                employee("Rodrigo Tavares", 2, cashier, 2450, 2),
                employee("Letícia Campos", 3, cashier, 2450, 1),
                employee("Marcos Vieira", 4, stockist, 2300, 1));
    }

    private Employee employee(String name, int seed, Office office, int salary, int years) {
        Employee e = new Employee();
        e.setName(name);
        e.setCpf(fakeCpf(seed));
        e.setEmail(email(name));
        e.setPhone("1190000%04d".formatted(seed));
        e.setBirthDate(LocalDate.of(1988 + seed * 2, seed + 2, 10 + seed));
        e.setAdmissionDate(LocalDate.now().minusYears(years).minusDays(seed * 17L));
        e.setSalary(BigDecimal.valueOf(salary));
        e.setAddress(new Address("01001000", "Praça da Sé", String.valueOf(100 + seed), "Sé", "São Paulo", "SP"));
        e.setOffice(office);
        employees.save(e);
        users.save(UserAccount.forEmployee(e, encoder.encode(e.getCpf())));
        return e;
    }

    /** Devolve o cupom de boas-vindas, usado em parte das vendas. */
    private Coupon createCoupons() {
        coupons.save(coupon("VERAO25", Coupon.Type.FIXED, "25", "200", LocalDate.now().plusDays(60)));
        coupons.save(coupon("INVERNO15", Coupon.Type.PERCENT, "15", "150", LocalDate.now().minusDays(90)));
        return coupons.save(coupon("BEMVINDO10", Coupon.Type.PERCENT, "10", "0", null));
    }

    private static Coupon coupon(String code, Coupon.Type type, String value, String min, LocalDate until) {
        Coupon c = new Coupon();
        c.setCode(code);
        c.setType(type);
        c.setValue(new BigDecimal(value));
        c.setMinTotal(new BigDecimal(min));
        c.setValidUntil(until);
        return c;
    }

    private void createSales(List<Product> catalog, List<Customer> people, List<Employee> team, Coupon welcome) {
        List<String> sellers = List.of(team.get(1).getName(), team.get(1).getName(), team.get(2).getName(),
                team.get(2).getName(), team.get(0).getName());
        int[] hours = {10, 11, 11, 12, 12, 13, 14, 15, 16, 17, 17, 18, 18, 18, 19, 19, 20};
        LocalDateTime now = LocalDateTime.now();
        List<LocalDateTime> moments = new ArrayList<>();
        for (int d = DAYS; d >= 0; d--) {
            LocalDate date = now.toLocalDate().minusDays(d);
            DayOfWeek day = date.getDayOfWeek();
            double growth = 1 + (DAYS - d) / (double) DAYS * 0.5;
            int base = switch (day) {
                case SATURDAY -> 7;
                case FRIDAY -> 5;
                case SUNDAY -> 2;
                default -> 3;
            };
            int count = (int) Math.round(base * growth * (0.6 + random.nextDouble() * 0.8));
            for (int i = 0; i < count; i++) {
                LocalDateTime moment = date.atTime(hours[random.nextInt(hours.length)], random.nextInt(60));
                if (moment.isBefore(now)) moments.add(moment);
            }
        }
        Collections.sort(moments);
        List<Sale> all = new ArrayList<>();
        for (LocalDateTime moment : moments) {
            Sale sale = new Sale();
            sale.setMoment(moment);
            sale.setSellerName(sellers.get(random.nextInt(sellers.size())));
            Set<Product> chosen = new LinkedHashSet<>();
            int items = 1 + (int) Math.floor(Math.pow(random.nextDouble(), 2) * 3);
            // O sorteio enviesado cria campeões de venda, como numa loja de verdade.
            while (chosen.size() < items) {
                chosen.add(catalog.get((int) (Math.pow(random.nextDouble(), 1.5) * 97) % catalog.size()));
            }
            chosen.forEach(p -> sale.getItems().add(new SaleItem(p, random.nextInt(6) == 0 ? 2 : 1)));
            BigDecimal subtotal = sale.getItems().stream().map(SaleItem::subtotal)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            sale.setSubtotal(subtotal);
            if (random.nextInt(9) == 0) {
                sale.setCouponCode(welcome.getCode());
                sale.setDiscount(welcome.discountFor(subtotal));
                welcome.use();
            }
            sale.setTotal(subtotal.subtract(sale.getDiscount()));
            pay(sale);
            if (random.nextInt(10) < 7) {
                sale.linkCustomer(people.get((int) (Math.pow(random.nextDouble(), 1.6) * people.size())));
            }
            if (random.nextInt(45) == 0) {
                sale.setStatus(Sale.Status.CANCELLED);
                sale.setCancelledAt(moment.plusMinutes(12));
                sale.setCancelReason("Cliente desistiu da compra");
            }
            all.add(sale);
        }
        sales.saveAll(all);
    }

    private void pay(Sale sale) {
        int dice = random.nextInt(100);
        PaymentMethod method = dice < 38 ? PaymentMethod.PIX : dice < 72 ? PaymentMethod.CREDIT
                : dice < 90 ? PaymentMethod.DEBIT : PaymentMethod.MONEY;
        sale.setPayment(method);
        if (method == PaymentMethod.CREDIT) sale.setInstallments(1 + random.nextInt(6));
        if (method == PaymentMethod.MONEY) {
            sale.setCashAmount(sale.getTotal());
            sale.setCashReceived(sale.getTotal());
        }
    }

    /** Começa com zeros para ser claramente fictício, mas passa na validação. */
    private static String fakeCpf(int seed) {
        String base = "%09d".formatted(seed);
        return base + CpfValidator.checkDigits(base);
    }

    private static String email(String name) {
        String[] parts = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).split(" ");
        return parts[0] + "." + parts[parts.length - 1] + "@example.com";
    }

    private static BigDecimal money(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
