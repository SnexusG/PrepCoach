/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] height) {
        if (height.length < 2 || height.length > 100_000) return "height.length must be 2..100000, got " + height.length;
        for (int h : height) if (h < 0 || h > 10_000) return "height out of range: " + h;
        return null;
    }
}
