/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(char[][] grid) {
        if (grid.length < 1 || grid.length > 300) return "m must be 1..300, got " + grid.length;
        for (char[] row : grid) {
            if (row.length != grid[0].length) return "rows differ in length";
            if (row.length < 1 || row.length > 300) return "n must be 1..300, got " + row.length;
            for (char c : row) if (c != '0' && c != '1') return "cell is not '0' or '1': " + c;
        }
        return null;
    }
}
