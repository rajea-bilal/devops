# Greeting workflow

So this is my own custom GitHub Action. It says hello to someone and records the time. It gets used by the workflow in .github/workflows/greeting.yaml, which runs every time I push changes to the CICD folder (or to the workflow file itself).

The workflow file has to live in .github/workflows at the very top of the repo, otherwise GitHub doesn't find it. But the action itself can live anywhere, so I keep it in CICD/custom_actions with the rest of my CI/CD stuff.

## How the workflow file is set up

The whole file is the workflow. Inside it there's one job called greeting, and inside that job there are 3 steps. The steps all run one after the other on the same Ubuntu machine that GitHub gives us.

```yaml
name: Greeting Workflow
on:
  push:
    paths: # only run when the CICD folder or this workflow changes
      - "CICD/**"
      - ".github/workflows/greeting.yaml"

jobs: # jobs in the workflow
  greeting:
    runs-on: ubuntu-latest
    steps:
```

Each step has a name, which is just the label you see in the logs. Step 2 also has an id (greet), which is basically a nickname so the other steps can refer back to it.

## Step 1 - check out the repo

```yaml
- name: check out the repo
  uses: actions/checkout@v6
```

This copies my repo files onto the Ubuntu machine. If I didn't do this the machine wouldn't have the custom_actions folder so it wouldn't be able to run my action.

## Step 2 - run my greeting actions

```yaml
- name: Run my greeting actions
  id: greet
  uses: ./CICD/custom_actions
  with:
    who-to-greet: Rajea # here we pass the input that will be read in the custom_actions folder
```

uses: ./CICD/custom_actions tells GitHub to go into the CICD/custom_actions folder and run the action in there. Then with: who-to-greet: Rajea is where I pass in the name.

GitHub reads action.yaml first. That file says the action takes in one input (who-to-greet), gives back one output (time), and that it should run dist/index.js using node.

```yaml
inputs:
  who-to-greet:
    description: who to greet
    required: true
    default: Friend

outputs: # the output from this github Action is called time
  time:
    description: time of greeting

runs:
  using: node20
  main: dist/index.js # tells runner which js file to execute
```

Then the javascript runs. It grabs the name I passed in using core.getInput, prints Hello, Rajea, and then saves the current time as an output called time using core.setOutput.

```js
const nameToGreet = core.getInput("who-to-greet");
console.log(`Hello, ${nameToGreet}`);
// gets the time on the machine running the action,
// saves it as output called time
core.setOutput("time", new Date().toTimeString());
```

If I don't pass a name in it just defaults to Friend.

## Step 3 - show the greeting time

```yaml
- name: Show the greeting time
  env:
    GREETING_TIME: ${{ steps.greet.outputs.time }}
  run: echo "Greeting time was $GREETING_TIME"
```

This is the bit that confused me at first. The way I read steps.greet.outputs.time is: go to the steps, find the one with the id greet, look at what it gave back (outputs), and take the one called time. The ${{ }} part means GitHub works out the value before the step runs.

So GREETING_TIME ends up holding the time, and then echo prints it out. Just make sure GREETING_TIME is spelt the same in both places, I had a typo before (GRETTING) and it printed nothing.

## Checking it worked

Go to the Actions tab on GitHub, click the latest Greeting Workflow run, then the greeting job. Open Run my greeting actions to see the hello message and Show the greeting time to see the time.

![Greeting workflow run on GitHub Actions](pipeline-in-action.png)

You can see Hello, Rajea printed under Run my greeting actions. This screenshot was from before I fixed the GRETTING typo, which is why the time is blank after "Greeting time was".

## Why there's a dist folder

My index.js uses the @actions/core package but GitHub doesn't install packages for you. So before pushing I run this on my mac:

```
ncc build index.js
```

It bundles my code and the package into one file at dist/index.js. That's the file GitHub actually runs.

If I change index.js I need to rebuild and commit dist/index.js again, otherwise GitHub just runs the old version. If I only change the yaml files I don't need to rebuild.
