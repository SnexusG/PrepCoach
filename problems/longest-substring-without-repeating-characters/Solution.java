import java.util.*;

class Solution {
    public int lengthOfLongestSubstring(String s) {
        
        int[] posn = new int[256];
        Arrays.fill(posn, -1);
        int ans = Math.min(1, s.length());

        int startIdx = -1; 

        for(int i = 0; i < s.length(); ++i){
            if(posn[s.charAt(i)] >= startIdx){
                startIdx = posn[s.charAt(i)]+1;
            }
            posn[s.charAt(i)] = i;

            ans = Math.max(ans, (i - startIdx)+1);
        }

        return ans;
    }
}
