/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(int[] nums) {
        if (nums.length < 2 || nums.length > 100_000) return "nums.length must be 2..100000, got " + nums.length;
        for (int x : nums) if (x < -30 || x > 30) return "value out of range: " + x;
        long pre = 1, suf = 1;
        for (int i = 0; i < nums.length; i++) {
            pre *= nums[i];
            suf *= nums[nums.length - 1 - i];
            if (Math.abs(pre) > Integer.MAX_VALUE || Math.abs(suf) > Integer.MAX_VALUE) return "a prefix or suffix product overflows int";
        }
        return null;
    }
}
