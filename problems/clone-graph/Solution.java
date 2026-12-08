import java.util.*;

// Node (val, neighbors) is defined in Node.java next to this file.
class Solution {
    public Node cloneGraph(Node node) {
        if(node == null)
            return null;

        Node[] visitedCloneNodes = new Node[101];

        Node resultNode = new Node();
        resultNode.val = node.val;

        Queue<Node> graphQ = new ArrayDeque<>();
        Queue<Node> cloneGraphQ = new ArrayDeque<>();
        cloneGraphQ.offer(resultNode);
        graphQ.offer(node);

        visitedCloneNodes[resultNode.val] = resultNode;

        while(!graphQ.isEmpty()){
            Node currNode = graphQ.poll();
            Node cloneNode = cloneGraphQ.poll();

            List<Node> currNeighbors = new ArrayList<>();

            for(Node neighbor : currNode.neighbors){
                if(visitedCloneNodes[neighbor.val] != null){
                    currNeighbors.add(visitedCloneNodes[neighbor.val]);
                }else{
                    Node clonedNeighbor = new Node();
                    clonedNeighbor.val = neighbor.val;
                    currNeighbors.add(clonedNeighbor);
                    visitedCloneNodes[clonedNeighbor.val] = clonedNeighbor;
                    graphQ.offer(neighbor);
                    cloneGraphQ.offer(clonedNeighbor);
                }
            }
            cloneNode.neighbors = currNeighbors;
        }

        return resultNode;
    }
}
