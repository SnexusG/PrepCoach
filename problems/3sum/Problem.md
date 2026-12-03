# 3Sum
**Difficulty:** medium · **Original:** https://leetcode.com/problems/3sum/

Given an integer array `nums`, return every set of three values `[nums[i], nums[j], nums[k]]` taken from three
**different positions** `i`, `j`, `k` whose sum is exactly `0`.

The answer must not contain the same triplet twice (two triplets are the same if they hold the same three values,
whatever the order). The triplets, and the numbers inside each triplet, may be returned in any order.

## Constraints
- `3 <= nums.length <= 3000`
- `-10^5 <= nums[i] <= 10^5`

## Examples
```
Input:  nums = [-1,0,1,2,-1,-4]
Output: [[-1,-1,2],[-1,0,1]]
```
```
Input:  nums = [0,1,1]
Output: []
```
```
Input:  nums = [0,0,0]
Output: [[0,0,0]]
```

## Signature
```java
class Solution {
    public List<List<Integer>> threeSum(int[] nums)
}
```
