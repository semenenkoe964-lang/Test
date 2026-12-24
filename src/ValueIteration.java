import java.util.List;

final class ValueIteration {
    record Result(List<Integer> path, int sweeps, long updates) {}

    static Result solve(Maze maze, double gamma) {
        double[] value = new double[maze.size()];
        double[] updated = new double[maze.size()];
        int[] policy = new int[maze.size()];
        long updates = 0;
        for (int sweep = 1; sweep <= 10_000; sweep++) {
            double delta = 0;
            for (int state : maze.cells) {
                if (state == maze.goal) continue;
                double best = Double.NEGATIVE_INFINITY;
                for (int action = 0; action < Maze.ACTIONS; action++) {
                    int next = maze.step(state, action);
                    double score = maze.reward(next) + gamma * value[next];
                    if (score > best) {
                        best = score;
                        policy[state] = action;
                    }
                }
                updated[state] = best;
                delta = Math.max(delta, Math.abs(best - value[state]));
                updates++;
            }
            if (delta < 1e-6) {
                return new Result(maze.follow(s -> policy[s]), sweep, updates);
            }
            double[] previous = value;
            value = updated;
            updated = previous;
        }
        throw new IllegalStateException("Нет сходимости за 10 000 проходов");
    }
}
