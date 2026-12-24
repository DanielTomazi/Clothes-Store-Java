package br.sistemalojaroupas.product;

import static br.sistemalojaroupas.common.BusinessException.notFound;

import br.sistemalojaroupas.activity.ActivityService;
import br.sistemalojaroupas.activity.Activity.Kind;
import br.sistemalojaroupas.common.BusinessException;
import br.sistemalojaroupas.product.StockMovement.Type;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Único ponto do sistema que altera a quantidade de um produto. */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class StockService {

    private final ProductRepository products;
    private final StockMovementRepository movements;
    private final ActivityService activities;

    public Map<Long, Product> lock(Collection<Long> ids) {
        return products.lockAll(ids).stream().collect(Collectors.toMap(Product::getId, Function.identity()));
    }

    public Product lock(Long id) {
        Product product = lock(List.of(id)).get(id);
        if (product == null || !product.isActive()) throw notFound("Produto não encontrado.");
        return product;
    }

    public void move(Product product, Type type, int delta, String reason, String userName) {
        if (product.getQuantity() + delta < 0) {
            throw BusinessException.conflict("Estoque insuficiente de %s, tamanho %s. Disponível: %d."
                    .formatted(product.getDescription(), product.getSize(), product.getQuantity()));
        }
        boolean wasLow = product.isLowStock();
        product.changeQuantity(delta);
        movements.save(new StockMovement(product, type, delta, reason, userName));

        if (!wasLow && product.isLowStock()) {
            String left = product.getQuantity() == 0 ? "acabou no estoque"
                    : product.getQuantity() == 1 ? "tem só 1 peça" : "tem só %d peças".formatted(product.getQuantity());
            activities.record(Kind.LOW_STOCK, "%s (%s) %s".formatted(
                    product.getDescription(), product.getSize(), left), product.getId());
        }
    }
}
