package br.sistemalojaroupas.common;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/** CSV no formato que o Excel em português abre direto: BOM, ponto e vírgula e vírgula decimal. */
public final class Csv {

    private final StringBuilder out = new StringBuilder("\uFEFF");

    public Csv row(Object... cells) {
        for (int i = 0; i < cells.length; i++) {
            if (i > 0) out.append(';');
            out.append(cell(cells[i]));
        }
        out.append("\r\n");
        return this;
    }

    public ResponseEntity<byte[]> download(String fileName) {
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(fileName).build().toString())
                .body(out.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static String cell(Object value) {
        if (value == null) return "";
        if (value instanceof BigDecimal money) return money.toPlainString().replace('.', ',');
        if (value instanceof Number) return value.toString();
        String text = value.toString();
        // Evita que um nome iniciado por "=" seja executado como fórmula na planilha.
        if (!text.isEmpty() && "=+-@\t\r".indexOf(text.charAt(0)) >= 0) text = "'" + text;
        return '"' + text.replace("\"", "\"\"") + '"';
    }
}
