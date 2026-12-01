import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();

        HashMap<Integer,Integer> occMap = new HashMap<>();
        
        Arrays.sort(nums);
        
        for(int num : nums){
            if(occMap.containsKey(num)){
                occMap.merge(num, 1, Integer::sum);
            }else{
                occMap.put(num, 1);
            }
        }

        HashMap<Integer,Integer> tempOccMap = new HashMap<>(occMap);
        for(int i = 0; i < nums.length; ++i){

            tempOccMap.merge(nums[i], -1, Integer::sum);

            while(i > 0 && i < nums.length && nums[i] == nums[i-1]){
                i+=1;
                tempOccMap.merge(nums[i], -1, Integer::sum);
            }
            HashMap<Integer, Integer> ogMap = new HashMap<>(tempOccMap);

            for(int j = i+1; j < nums.length; ++j){

               tempOccMap.merge(nums[j], -1, Integer::sum);
                while(j > i+1 && j < nums.length && nums[j] == nums[j-1]){
                    tempOccMap.merge(nums[j], -1, Integer::sum);
                    j+=1;
                }
                if(j >= nums.length){
                    break;
                }
                int req = -(nums[i]+nums[j]);
                if(tempOccMap.containsKey(req) && tempOccMap.get(req) > 0){
                    List<Integer> ans = new ArrayList<>(List.of(nums[i], nums[j], req));
                    result.add(ans);
                }
            }
            tempOccMap = ogMap;
        }



        return result;
    }
}
