/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(String[] strs) {
        if (strs.length < 1 || strs.length > 10_000) return "number of words must be 1..10000, got " + strs.length;
        for (String s : strs) {
            if (s.length() > 100) return "word longer than 100";
            for (char c : s.toCharArray()) if (c < 'a' || c > 'z') return "word has a character outside a-z: " + c;
        }
        return null;
    }
}
