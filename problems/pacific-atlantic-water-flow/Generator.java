import java.util.Random;

class Generator {
    public static Object generate(Random rnd, int n) {
        int side = Math.max(1, Math.min(200, n));
        int m = rnd.nextInt(4) == 0 ? Math.max(1, rnd.nextInt(side) + 1) : side;
        int w = rnd.nextInt(4) == 0 ? Math.max(1, rnd.nextInt(side) + 1) : side;
        int mode = rnd.nextInt(3);
        int r = mode == 0 ? 2 : mode == 1 ? 6 : 100000;
        int[][] g = new int[m][w];
        for (int i = 0; i < m; i++)
            for (int j = 0; j < w; j++) {
                if (mode == 2 && rnd.nextBoolean()) g[i][j] = (i + j) * 200 + rnd.nextInt(300);
                else g[i][j] = rnd.nextInt(r + 1);
            }
        return new Object[] {g};
    }
}
