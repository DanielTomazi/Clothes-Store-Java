package br.sistemalojaroupas.employee;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Employee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 11)
    private String cpf;

    @Column(nullable = false)
    private String name;

    /** Também é o login do funcionário. */
    @Column(nullable = false, unique = true)
    private String email;

    private String phone;
    private LocalDate birthDate;
    private LocalDate admissionDate;

    @Column(precision = 12, scale = 2)
    private BigDecimal salary;

    @Embedded
    private Address address;

    @ManyToOne(optional = false)
    private Office office;
}
