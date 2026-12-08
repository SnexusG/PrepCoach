/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(String s) {
        if (s.length() > 50_000) return "s longer than 50000";
        for (char c : s.toCharArray()) if (c < 32 || c > 126) return "character outside letters, digits, symbols and space: " + (int) c;
        return null;
    }
}
