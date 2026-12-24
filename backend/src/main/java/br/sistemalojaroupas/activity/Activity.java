package br.sistemalojaroupas.activity;

import br.sistemalojaroupas.employee.Permission;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;

/** Acontecimento da loja exibido na central de notificações. */
@Entity
@Getter
@NoArgsConstructor
public class Activity {

    @Getter
    @RequiredArgsConstructor
    public enum Kind {
        SALE_CREATED(Permission.SALE),
        SALE_CANCELLED(Permission.SALE),
        LOW_STOCK(Permission.PRODUCT),
        PRODUCT_CREATED(Permission.PRODUCT),
        CUSTOMER_CREATED(Permission.CUSTOMER),
        GOAL_REACHED(Permission.DASHBOARD);

        private final Permission audience;
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Kind kind;

    @Column(nullable = false, length = 400)
    private String message;

    /** Id da venda, do produto ou do cliente, conforme o tipo. */
    private Long targetId;

    private LocalDateTime moment;

    Activity(Kind kind, String message, Long targetId, LocalDateTime moment) {
        this.kind = kind;
        this.message = message;
        this.targetId = targetId;
        this.moment = moment;
    }
}
