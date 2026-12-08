import java.util.List;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(List<String> strs) {
        if (strs.size() > 200) return "more than 200 strings";
        for (String s : strs) {
            if (s == null) return "null string";
            if (s.length() > 200) return "string longer than 200";
            for (char c : s.toCharArray()) if (c > 255) return "character outside extended ASCII: " + (int) c;
        }
        return null;
    }
}
