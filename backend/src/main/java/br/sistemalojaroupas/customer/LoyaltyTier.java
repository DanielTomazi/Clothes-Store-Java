package br.sistemalojaroupas.customer;

import java.math.BigDecimal;

/** Nível de fidelidade, calculado pelo total já comprado. */
public enum LoyaltyTier {
    BASIC(0), SILVER(1500), GOLD(5000), DIAMOND(10000);

    private final BigDecimal from;

    LoyaltyTier(int from) {
        this.from = BigDecimal.valueOf(from);
    }

    public static LoyaltyTier of(BigDecimal spent) {
        LoyaltyTier tier = BASIC;
        for (LoyaltyTier t : values()) {
            if (spent.compareTo(t.from) >= 0) tier = t;
        }
        return tier;
    }

    /** Valor em que o próximo nível começa, ou null no último. */
    public BigDecimal nextAt() {
        return this == DIAMOND ? null : values()[ordinal() + 1].from;
    }
}
