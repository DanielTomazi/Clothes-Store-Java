package br.sistemalojaroupas.common;

import java.text.Normalizer;
import java.util.Locale;

public final class Text {

    private Text() {}

    /** Minúsculas e sem acento, para que "calca" encontre "Calça". */
    public static String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    /** Padrão "contém" para LIKE, com os curingas do usuário escapados. */
    public static String contains(String value) {
        String escaped = normalize(value).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + escaped + "%";
    }

    public static String digits(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }

    public static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
