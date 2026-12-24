package br.sistemalojaroupas.sale;

import br.sistemalojaroupas.common.Text;
import br.sistemalojaroupas.customer.Customer;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(indexes = {@Index(columnList = "moment"), @Index(columnList = "customer_id")})
public class Sale {

    public enum Status { COMPLETED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDateTime moment = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.COMPLETED;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "sale_id", nullable = false)
    @OrderBy("id")
    private List<SaleItem> items = new ArrayList<>();

    /** Nome de quem vendeu no momento da venda. Continua valendo se o funcionário sair. */
    @Column(nullable = false)
    private String sellerName;

    @ManyToOne(fetch = FetchType.LAZY)
    private Customer customer;

    private String customerName;

    @Setter(lombok.AccessLevel.NONE)
    private String customerSearch;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentMethod payment;

    private Integer installments;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal subtotal;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal discount = BigDecimal.ZERO;

    private String couponCode;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal total;

    /** Parte paga em dinheiro. */
    @Column(precision = 12, scale = 2)
    private BigDecimal cashAmount;

    @Column(precision = 12, scale = 2)
    private BigDecimal cashReceived;

    private LocalDateTime cancelledAt;
    private String cancelReason;

    public void linkCustomer(Customer customer) {
        this.customer = customer;
        this.customerName = customer.getName();
        this.customerSearch = Text.normalize(customer.getName());
    }

    public BigDecimal change() {
        return cashReceived == null ? null : cashReceived.subtract(cashAmount);
    }

    public BigDecimal cost() {
        return items.stream().map(SaleItem::cost).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
