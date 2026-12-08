/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] nums) {
        if (nums.length < 3 || nums.length > 3000) return "nums.length must be 3..3000, got " + nums.length;
        for (int x : nums) if (x < -100_000 || x > 100_000) return "value out of range: " + x;
        return null;
    }
}
