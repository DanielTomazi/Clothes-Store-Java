package br.sistemalojaroupas.product;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

    boolean existsByBrandId(Long id);

    boolean existsByColorId(Long id);

    boolean existsByCategoryId(Long id);

    /** Trava as linhas em ordem fixa: duas vendas simultâneas não vendem a mesma peça nem entram em deadlock. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id in :ids order by p.id")
    List<Product> lockAll(Collection<Long> ids);

    @Query("select p from Product p where p.active and p.quantity <= p.minQuantity order by p.quantity, p.id")
    List<Product> findLowStock();
}
