package br.sistemalojaroupas.customer;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    boolean existsByCpfAndIdNot(String cpf, Long id);

    /** {@code digits} vazio desliga a busca por CPF, que só faz sentido com números. */
    @Query("""
            select c from Customer c
            where c.searchText like :text escape '\\'
               or (:digits <> '' and c.cpf like concat(:digits, '%'))
            """)
    Page<Customer> search(String text, String digits, Pageable page);
}
