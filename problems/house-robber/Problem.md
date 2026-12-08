# House Robber
**Medium** · [Original](https://leetcode.com/problems/house-robber/)

A row of houses each holds some amount of money; `nums[i]` is the amount in house `i`.
You may take money from any set of houses, as long as no two of them are next to each other
(taking from neighbouring houses triggers the alarm).

Return the largest total you can take.

## Constraints
- `1 <= nums.length <= 100`
- `0 <= nums[i] <= 400`

## Examples
- `nums = [4,1,2,7]` → `11` (houses 0 and 3)
- `nums = [5,9,4]` → `9` (the middle house alone ties with 5 + 4)
- `nums = [6]` → `6`

## Signature
`public int rob(int[] nums)`
