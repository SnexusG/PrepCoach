/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] nums) {
        if (nums.length < 1 || nums.length > 100) return "nums.length must be 1..100, got " + nums.length;
        for (int x : nums) if (x < 0 || x > 400) return "value out of range: " + x;
        return null;
    }
}
