package br.sistemalojaroupas.customer;

import br.sistemalojaroupas.common.Text;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 11)
    private String cpf;

    @Column(nullable = false)
    private String name;

    /** Nome sem acento e em minúsculas, usado só na busca. */
    @Setter(lombok.AccessLevel.NONE)
    private String searchText;

    private String email;
    private String phone;
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    @PreUpdate
    void updateSearchText() {
        searchText = Text.normalize(name);
    }
}
