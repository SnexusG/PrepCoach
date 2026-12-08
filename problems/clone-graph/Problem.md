# Clone Graph

**Medium** · [Original](https://leetcode.com/problems/clone-graph/)

You are given a reference to one node of a connected, undirected graph. Return a **deep copy** of the whole graph,
as the reference to the copy of the given node.

Each node has a value and a list of its neighbors:

```java
class Node {
    public int val;
    public List<Node> neighbors;
}
```

The copy must have the same values and connections, and must not reuse any node object from the original.

Tests describe a graph as an adjacency list: the i-th list (starting at 1) holds the values of the neighbors of the
node with value i. The node you receive is always the one with value 1.

## Constraints
- The graph has between 0 and 100 nodes. With 0 nodes you receive `null`.
- Node values are unique and run from 1 to n.
- No self-loops and no repeated edges.
- Every node is reachable from the given node.

## Examples
1. Input: `[[2,4],[1,3],[2,4],[1,3]]` → Output: `[[2,4],[1,3],[2,4],[1,3]]` (four nodes in a ring, copied).
2. Input: `[[]]` → Output: `[[]]` (one node, no neighbors).
3. Input: `[]` → Output: `[]` (no graph).

## Signature
```java
public Node cloneGraph(Node node)
```
