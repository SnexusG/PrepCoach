class Solution {
    public int rob(int[] nums) {
        
        int ans1 = 0;
        int ans2 = nums[0];
        int lookup1 = 0;
        int lookup2 = 0;
        int lookup3 = 0;

        int lookup21 = 0;
        int lookup22 = 0;
        int lookup23 = 0;

        int curr2 = 0;

        for(int i = nums.length-1; i >= 0; --i){
            
            int curr = nums[i] + Math.max(lookup2, lookup3);

            int tempLookup2 = lookup2;
            lookup2 = lookup1;
            lookup1 = curr;
            lookup3 = tempLookup2;

            if(i != nums.length-1){
                curr2 = nums[i] + Math.max(lookup22, lookup23);
                tempLookup2 = lookup22;
                lookup22 = lookup21;
                lookup21 = curr2;
                lookup23 = tempLookup2;
            }
            
            if(i != 0)
                ans1 = Math.max(ans1, curr);          

            ans2 = Math.max(ans2, curr2);
        }

        return Math.max(ans1, ans2);
    }
}
