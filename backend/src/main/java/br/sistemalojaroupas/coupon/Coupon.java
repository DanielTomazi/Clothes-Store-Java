package br.sistemalojaroupas.coupon;

import br.sistemalojaroupas.common.BusinessException;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Coupon {

    public enum Type { PERCENT, FIXED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Type type;

    @Column(name = "discount_value", precision = 12, scale = 2, nullable = false)
    private BigDecimal value;

    @Column(precision = 12, scale = 2, nullable = false)
    private BigDecimal minTotal = BigDecimal.ZERO;

    /** Último dia de validade, inclusive. Null não expira. */
    private LocalDate validUntil;

    /** Null não tem limite. */
    private Integer maxUses;

    @Setter(lombok.AccessLevel.NONE)
    private int uses;

    private boolean active = true;

    /** Valor do desconto, ou erro explicando por que o cupom não vale. */
    public BigDecimal discountFor(BigDecimal subtotal) {
        if (!active) throw BusinessException.invalid("O cupom %s está desativado.".formatted(code));
        if (validUntil != null && LocalDate.now().isAfter(validUntil)) {
            throw BusinessException.invalid("O cupom %s venceu.".formatted(code));
        }
        if (maxUses != null && uses >= maxUses) {
            throw BusinessException.invalid("O cupom %s já foi usado o máximo de vezes.".formatted(code));
        }
        if (subtotal.compareTo(minTotal) < 0) {
            throw BusinessException.invalid("O cupom %s vale para compras a partir de R$ %s."
                    .formatted(code, minTotal.toPlainString().replace('.', ',')));
        }
        BigDecimal discount = type == Type.FIXED ? value
                : subtotal.multiply(value).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        return discount.min(subtotal).setScale(2, RoundingMode.HALF_UP);
    }

    public void use() {
        uses++;
    }

    public void giveBack() {
        uses = Math.max(0, uses - 1);
    }
}
