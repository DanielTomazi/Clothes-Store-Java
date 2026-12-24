package br.sistemalojaroupas.product;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Extrato do estoque: toda mudança de quantidade gera uma linha. */
@Entity
@Getter
@NoArgsConstructor
@Table(indexes = @Index(columnList = "product_id"))
public class StockMovement {

    public enum Type { ENTRY, ADJUSTMENT, LOSS, SALE, SALE_CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Product product;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Type type;

    private int delta;
    private int balance;
    private String reason;
    private String userName;
    private LocalDateTime moment;

    StockMovement(Product product, Type type, int delta, String reason, String userName) {
        this.product = product;
        this.type = type;
        this.delta = delta;
        this.balance = product.getQuantity();
        this.reason = reason;
        this.userName = userName;
        this.moment = LocalDateTime.now();
    }
}
