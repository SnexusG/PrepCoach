import java.util.*;

class Solution {
    public int numIslands(char[][] grid) {
        
        int ans = 0;

        for(int i = 0; i < grid.length; ++i){
            for(int j = 0; j < grid[0].length; ++j){
                if(grid[i][j] != '2' && grid[i][j] == '1'){
                    // new island
                    ans+=1;
                    grid = markVisits(grid, i, j);
                }
            }
        }

        return ans;
    }

    private char[][] markVisits(char[][] grid, int i, int j){
        if(i >= grid.length || j >= grid[0].length || i < 0 || j < 0 || grid[i][j] != '1'){
            return grid;
        }

        grid[i][j] = '2';
        markVisits(grid, i, j+1);
        markVisits(grid, i+1, j);
        markVisits(grid, i-1, j);
        markVisits(grid, i, j-1);
        
        return grid;
    }
}
