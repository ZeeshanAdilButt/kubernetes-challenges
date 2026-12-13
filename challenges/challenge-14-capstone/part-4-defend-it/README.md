# Capstone part 4: defend it

Why you care: the interview round of a platform job is this: explain what you built, with your own numbers, to someone who can open your files. A recording proves you can do it without reading; the files prove the answers are true.

The idea: `DEFENCE.md` holds a `Recording:` line, a `CI run:` line and six questions from the interview rounds of earlier modules. You answer each in your own words, 40 words or more, with your own numbers from `facts.json`; at least six of the numbers in your answers must equal a value under `c14` in your facts. Then you record about five minutes, in one take, with no notes, and put the links in.

About 2 hours. No cluster is needed for the test; keep the cluster until the recording is done, because the suggested recording shows drill 3 live.

## The six questions

`## How does a rolling update avoid downtime?`, `## Should the database run in the cluster?`, `## How do you limit what a Pod can do?`, `## Describe a safe deploy pipeline for Kubernetes.`, `## How do you patch every node without downtime?`, `## Defend your platform: what breaks, how do you know, how do you recover?` Keep the headings exactly; the test matches them.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-14-capstone/part-4-defend-it/test.mjs` | Fails, one message per missing answer, link and number. |
| 2 | Write `DEFENCE.md`, record, upload, put the two links in. | |
| 3 | `node challenges/challenge-14-capstone/part-4-defend-it/run.mjs` | One line per scored line, then the four points only GitHub can show. |
| 4 | `node toolkit/facts.js c14.p4` | |
| 5 | `node --test challenges/challenge-14-capstone/part-4-defend-it/test.mjs` | Passes. |
| 6 | `git add challenges/challenge-14-capstone facts.json` | |
| 7 | `git commit -m "Capstone part 4: the defence"` | |
| 8 | `git push` | |
| 9 | `git tag capstone-v1` | Only when the Actions tab shows `kapra.yml` green for this commit. |
| 10 | `git push origin capstone-v1` | |
| 11 | `node toolkit/cluster.mjs delete kc-c14` | |
| 12 | `docker rm -f kc-registry` | |

## The test and the checklist

The test: `Recording line holds one https link`, `CI run line holds a link to a GitHub Actions run` (`https://github.com/<owner>/<repo>/actions/runs/<digits>`), `each of the six answers has 40 words or more`, `at least six numbers in DEFENCE.md match your facts (found <n>)`, then the static and facts checks of parts 1 to 3 once more (part 2's chart checks need Helm). `run.mjs` prints `run`, `secure`, `ship`, `rollout`, `break` and `defend`, each as `<passed> of <total> ok` or the first thing missing, then `numbers in DEFENCE.md that match your facts: <k> (6 needed)`, and writes `c14.p4.checklist_total_count`, `c14.p4.checklist_passed_count`, `c14.p4.defence_numbers_matched_count`, `c14.p4.runbook_failing_count` and `c14.p4.defence_failing_count`. It checks shape, not quality: write for a person who listens and can ask why.

A recording shows your screen: close `db.env` and any terminal that printed a Secret first, and never read a password aloud. A number from the chapters' sample runs instead of your `facts.json` is scored as copied.

## If it does not work

| You see | Do this |
|---|---|
| Fewer than six numbers match your facts | Use your numbers as `facts.json` has them, not rounded or from a chapter. |
| `kapra.yml` is red on GitHub | Open the first red step, read its first error line, fix, push, wait before you tag. |
