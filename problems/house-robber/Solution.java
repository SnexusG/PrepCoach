import java.util.Arrays;

class Solution {

    int[] idxStates = new int[101];

    public int rob(int[] nums) {
        Arrays.fill(idxStates, -1);
        return Math.max(maxRob(0, nums), maxRob(1, nums));
    }

    private int maxRob(int pickedIdx, int[] nums){
      if(pickedIdx >= nums.length){
        return 0;
      }
      if(idxStates[pickedIdx] != -1){
        return idxStates[pickedIdx];
      }
      idxStates[pickedIdx] = nums[pickedIdx] + Math.max(maxRob(pickedIdx+2, nums), maxRob(pickedIdx+3, nums));
      return idxStates[pickedIdx];
    }
}
