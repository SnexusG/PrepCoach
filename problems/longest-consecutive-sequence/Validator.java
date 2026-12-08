/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(long[] nums) {
        if (nums.length > 100_000) return "more than 100000 numbers";
        for (long x : nums) if (x < -1_000_000_000L || x > 1_000_000_000L) return "value out of range: " + x;
        return null;
    }
}
