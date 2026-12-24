package br.sistemalojaroupas.sale;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface SaleRepository extends JpaRepository<Sale, Long>, JpaSpecificationExecutor<Sale> {

    record CustomerTotals(Long customerId, Long purchases, BigDecimal total, LocalDateTime lastPurchase) {
    }

    @Query("""
            select new br.sistemalojaroupas.sale.SaleRepository$CustomerTotals(
                s.customer.id, count(s), sum(s.total), max(s.moment))
            from Sale s where s.customer.id in :ids and s.status = COMPLETED group by s.customer.id
            """)
    List<CustomerTotals> totalsByCustomer(Collection<Long> ids);

    List<Sale> findTop10ByCustomerIdOrderByMomentDesc(Long customerId);

    @Query("""
            select distinct s from Sale s left join fetch s.items
            where s.status = COMPLETED and s.moment >= :from order by s.moment
            """)
    List<Sale> completedSince(LocalDateTime from);

    @Query("select coalesce(sum(s.total), 0) from Sale s where s.status = COMPLETED and s.moment >= :from")
    BigDecimal revenueSince(LocalDateTime from);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Sale s where s.id = :id")
    Optional<Sale> lockById(Long id);

    @Modifying
    @Query("update Sale s set s.customer = null where s.customer.id = :customerId")
    void unlinkCustomer(Long customerId);
}
