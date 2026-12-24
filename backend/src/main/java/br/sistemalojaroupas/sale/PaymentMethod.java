package br.sistemalojaroupas.sale;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum PaymentMethod {
    PIX("Pix"),
    CREDIT("Crédito"),
    DEBIT("Débito"),
    MONEY("Dinheiro"),
    MONEY_CREDIT("Dinheiro e crédito");

    private final String label;
}
