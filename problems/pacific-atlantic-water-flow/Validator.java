class Validator {
    public static String validate(int[][] heights) {
        int m = heights.length;
        if (m < 1 || m > 200) return "rows must be 1..200, got " + m;
        int n = heights[0].length;
        if (n < 1 || n > 200) return "cols must be 1..200, got " + n;
        for (int[] row : heights) {
            if (row.length != n) return "ragged grid";
            for (int x : row) if (x < 0 || x > 100000) return "height out of range: " + x;
        }
        return null;
    }
}
