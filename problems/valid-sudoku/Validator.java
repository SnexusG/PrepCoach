/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(char[][] board) {
        if (board.length != 9) return "board must have 9 rows";
        for (char[] row : board) {
            if (row.length != 9) return "every row must have 9 cells";
            for (char c : row) if (c != '.' && (c < '1' || c > '9')) return "cell is not 1-9 or '.': " + c;
        }
        return null;
    }
}
