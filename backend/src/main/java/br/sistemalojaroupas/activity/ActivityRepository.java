package br.sistemalojaroupas.activity;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findTop30ByKindInOrderByIdDesc(Collection<Activity.Kind> kinds);
}
