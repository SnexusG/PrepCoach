import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();
        
        Arrays.sort(nums);

        for(int i = 0; i < nums.length; ++i){
            while(i > 0 && i < nums.length && nums[i-1] == nums[i]){
                i+=1;
            }
            if(i == nums.length)
                break;
            int reqSum = -nums[i];
            int j = i+1; int k = nums.length-1;
            while(j < k){
                int jkSum = nums[j] + nums[k];
                if(jkSum == reqSum){
                    List<Integer> res = new ArrayList<>(List.of(nums[i], nums[j], nums[k]));
                    result.add(res);           
                    j+=1;
                    while(j > 0 && j < nums.length && nums[j-1] == nums[j]){
                        j+=1;
                    }
                }else if(jkSum > reqSum){
                    k-=1;
                }else{
                    j+=1;
                }
            }
        }

        return result;
    }
}
