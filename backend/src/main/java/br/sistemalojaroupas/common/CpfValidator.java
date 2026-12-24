package br.sistemalojaroupas.common;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class CpfValidator implements ConstraintValidator<Cpf, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) return true;
        String d = Text.digits(value);
        if (d.length() != 11 || d.chars().distinct().count() == 1) return false;
        return d.endsWith(checkDigits(d.substring(0, 9)));
    }

    /** Os dois dígitos verificadores dos nove primeiros números. */
    public static String checkDigits(String nineDigits) {
        String first = nineDigits + digit(nineDigits);
        return first.substring(9) + digit(first);
    }

    private static int digit(String base) {
        int sum = 0;
        for (int i = 0; i < base.length(); i++) {
            sum += (base.charAt(i) - '0') * (base.length() + 1 - i);
        }
        int rest = sum % 11;
        return rest < 2 ? 0 : 11 - rest;
    }
}
