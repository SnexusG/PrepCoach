import java.util.*;

class Solution {
    public int findMin(int[] nums) {
        
        int l = 0;
        int r = nums.length-1;

        int ans = nums[0];

        while(l < r){
            if(r-l == 1){
                ans = Math.min(nums[l], nums[r]);
                break;
            }
            if(nums[l] < nums[r]){
                r = (r+l)/2;
            }else{
                int mid = (l+r)/2;
                if(nums[mid] > nums[l]){
                    l = mid;
                }else{
                    if(nums[mid] < nums[r]){
                        r = mid;
                    }else{
                        l = mid;
                    }
                }
            }
        }

        return ans;
    }
}
