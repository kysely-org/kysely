# AI Policy

Kysely is maintained by humans. Every issue, comment, security report and pull
request is read by a human with limited time.

## Collaborators

Collaborators, people invited to the [kysely-org](https://github.com/kysely-org)
organization, are allowed to drive agents when contributing.

They have earned our trust as individuals with a head on their shoulders and
good taste and judgement. They are known to use Kysely themselves. They push
back on agents' output, verify their work, and follow our
[style and design principles](./CONTRIBUTING.md#styledesign-philosophy). They
own what they submit, and they don't waste our time.

## External contributors

External contributors are not allowed to drive agents in pull requests.

We can spot who does, using various heuristics we shall not expose. We will not
accept those pull requests, and we may ban their authors from the
organization.

Also read and follow [CONTRIBUTING.md](./CONTRIBUTING.md).

## Issues and security reports

Using an agent to write an issue or a security report is fine. Append a line
to the description that credits the agent and model, followed by your prompts
in a collapsed section:

```md
Written with <agent> (<model>).

<details>
<summary>Prompts</summary>

...

</details>
```
