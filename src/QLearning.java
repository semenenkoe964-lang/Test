import java.util.List;
import java.util.Random;

final class QLearning {
    record Result(List<Integer> path, long steps, int successes, int episodes) {
        double successRate() {
            return 100.0 * successes / episodes;
        }
    }

    static Result train(Maze maze, double gamma, long seed, int episodes, int limit) {
        Random random = new Random(seed);
        double[][] q = new double[maze.size()][Maze.ACTIONS];
        double epsilon = 1.0;
        double alpha = 0.5;
        int successes = 0;
        long steps = 0;
        int[] ties = new int[Maze.ACTIONS];

        for (int episode = 0; episode < episodes; episode++) {
            int state = maze.start;
            for (int step = 0; step < limit; step++) {
                int action;
                if (random.nextDouble() < epsilon) {
                    action = random.nextInt(Maze.ACTIONS);
                } else {
                    double best = q[state][bestAction(q[state])];
                    int count = 0;
                    for (int a = 0; a < Maze.ACTIONS; a++) {
                        if (q[state][a] == best) ties[count++] = a;
                    }
                    action = ties[random.nextInt(count)];
                }

                int next = maze.step(state, action);
                double target = maze.reward(next);
                if (next != maze.goal) target += gamma * q[next][bestAction(q[next])];
                q[state][action] += alpha * (target - q[state][action]);
                steps++;
                state = next;
                if (state == maze.goal) {
                    successes++;
                    break;
                }
            }
            epsilon = Math.max(0.05, epsilon * 0.995);
        }
        List<Integer> path = maze.follow(s -> bestAction(q[s]));
        return new Result(path, steps, successes, episodes);
    }

    private static int bestAction(double[] scores) {
        int best = 0;
        for (int a = 1; a < scores.length; a++) {
            if (scores[a] > scores[best]) best = a;
        }
        return best;
    }
}
