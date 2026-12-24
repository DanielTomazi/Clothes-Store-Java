package br.sistemalojaroupas.employee;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Embeddable
public record Address(
        @NotBlank(message = "Informe o CEP") @Size(max = 9) String cep,
        @NotBlank(message = "Informe a rua") String street,
        @NotBlank(message = "Informe o número") @Column(name = "house_number") String number,
        @NotBlank(message = "Informe o bairro") String neighborhood,
        @NotBlank(message = "Informe a cidade") String city,
        @NotBlank(message = "Informe a UF") @Size(min = 2, max = 2, message = "UF tem 2 letras") String state) {
}
