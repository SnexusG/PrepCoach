class Solution {
    public int maxArea(int[] height) {
        
        int i = 0;
        int j = height.length - 1;
        int ans = 0;
        while(i < j){
            ans = Math.max(ans, (j-i)*Math.min(height[i], height[j]));
            if(height[i] < height[j]){
                i+=1;
            }else if(height[j] < height[i]){
                j-=1;
            }else{
                i+=1;
                j-=1;
            }
        }

        return ans;
    }
}
