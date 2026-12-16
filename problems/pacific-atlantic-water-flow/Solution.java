import java.util.*;

class Solution {
    public List<List<Integer>> pacificAtlantic(int[][] heights) {
        boolean[][] pacificReachable = new boolean[heights.length][heights[0].length];
        boolean[][] atlanticReachable = new boolean[heights.length][heights[0].length];

        List<List<Integer>> ans = new ArrayList<>();

        int r = 0; int c = 0;
        int offset = 0;
        while(r+offset < ((heights.length)/2 + heights.length%2)){
            r+=offset;
            c+=offset;
            while(c < heights[0].length-offset){
                ans.add(new ArrayList<>(List.of(r,c)));
                c+=1;
            }
            c-=1;
            r+=1;
            while(r < heights.length-offset){
                ans.add(new ArrayList<>(List.of(r,c)));
                r+=1;
            }
            r-=1;
            c-=1;
            while(c >= 0+offset){
                ans.add(new ArrayList<>(List.of(r,c)));
                c-=1;
            }
            c+=1;
            r-=1;
            while(r >= 0+offset){
                ans.add(new ArrayList<>(List.of(r,c)));
                r-=1;
            }
            r+=1;
            ans.add(new ArrayList<>(List.of(-1,-1)));
            offset+=1;
        }

        return ans;
    }
}
