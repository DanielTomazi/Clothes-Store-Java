package br.sistemalojaroupas.sale;

import br.sistemalojaroupas.catalog.Garment;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record SaleView(Long id, LocalDateTime moment, Sale.Status status, String sellerName, String customerName,
                       PaymentMethod payment, Integer installments, BigDecimal subtotal, BigDecimal discount,
                       String couponCode, BigDecimal total, BigDecimal cashAmount, BigDecimal cashReceived,
                       BigDecimal change, LocalDateTime cancelledAt, String cancelReason, List<Item> items) {

    public record Item(Long productId, String description, Garment garment, String brand, String color,
                       String colorHex, String size, BigDecimal unitPrice, int quantity, BigDecimal subtotal) {
    }

    public static SaleView of(Sale s) {
        return new SaleView(s.getId(), s.getMoment(), s.getStatus(), s.getSellerName(), s.getCustomerName(),
                s.getPayment(), s.getInstallments(), s.getSubtotal(), s.getDiscount(), s.getCouponCode(),
                s.getTotal(), s.getCashAmount(), s.getCashReceived(), s.change(), s.getCancelledAt(),
                s.getCancelReason(), s.getItems().stream().map(i -> new Item(i.getProductId(), i.getDescription(),
                        i.getGarment(), i.getBrandName(), i.getColorName(), i.getColorHex(), i.getSize(),
                        i.getUnitPrice(), i.getQuantity(), i.subtotal())).toList());
    }
}
