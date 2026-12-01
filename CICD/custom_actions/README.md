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

## Using the same action in a second workflow

I made another workflow, .github/workflows/custom.yaml, that uses the exact same action but passes in a different name. The point is to show the action is reusable. I wrote the code once in custom_actions and any workflow can use it just by pointing at the folder and giving it its own input.

```yaml
steps:
  - name: check out the repo
    uses: actions/checkout@v6

  - name: Run custom action
    uses: ./CICD/custom_actions
    with: # the input passed through
      who-to-greet: Wonderful World
```

This one doesn't have an id or a step to print the time, because I'm not using the time output here, just the greeting.

![Custom workflow run on GitHub Actions](custom-workflow.png)

Same action, different input, so this time it prints Hello, Wonderful World.

At first this workflow failed with "Invalid workflow file" because I had an extra dash before uses:, which made GitHub think the checkout was two separate steps. One of them only had a name and nothing to actually do. Every dash starts a new step, so if a line belongs to the same step it needs to line up under name: with no dash.

## Running it manually with a button

The other two workflows run by themselves when I push code. For this one, .github/workflows/manual-greeting.yaml, I wanted to run it myself whenever I like and type in who to greet.

```yaml
name: Manual greeting

on:
  workflow_dispatch: # enables the Run workflow button
    inputs:
      person:
        description: "Who would you like to greet"
        type: string
        required: true
        default: "Rajea"
```

workflow_dispatch is what adds a Run workflow button on GitHub. Pushing code doesn't start this one at all, it only runs when I click the button.

The inputs part is what adds the text box. I made one input called person. The description is the question you see above the box, default is what's already filled in (Rajea), and required means it can't be left empty.

```yaml
jobs:
  greet:
    runs-on: ubuntu-latest

    steps:
      - name: Check out the repo
        uses: actions/checkout@v6

      - name: Run my greeting actions
        uses: ./CICD/custom_actions
        with:
          who-to-greet: ${{ inputs.person }}
          # passes what i type into the existing action
```

The steps are the same as before, it's still my same custom action. The only difference is the name isn't written into the file anymore. ${{ inputs.person }} grabs whatever I typed in the box and passes it into the action as who-to-greet.

So there are kind of two inputs here, one feeding into the other:

1. person is the input to the workflow (what I type in the box on GitHub)
2. who-to-greet is the input to my action (what index.js reads with core.getInput)

### How to run it

Go to the Actions tab, click Manual greeting on the left, then click Run workflow. A box pops up asking "Who would you like to greet", type a name in and press the green Run workflow button.

![Run workflow button with the name box](output-manual-workflow.png)

I typed in Beautiful viewer, and here's the result:

![Manual greeting run showing Hello, Beautiful viewer](manual-workflow-run.png)

The Run workflow button only shows up once the workflow file is on the main branch, so I had to push it first before I could see it.

## Adding a second input

Next I wanted to choose the greeting too, not just the name. So I added a second input called greeting to the manual workflow:

```yaml
      greeting:
        description: "How would you like to be greeted"
        type: string
        required: true
        default: "Hi"
```

and passed it into the action alongside the name:

```yaml
        with:
          who-to-greet: ${{ inputs.person }}
          greeting: ${{ inputs.greeting }}
```

Now when I click Run workflow there are two boxes, one for the name and one for the greeting.

![Run workflow box with the second greeting input](second-input-manual-workflow.png)

### The action had to change too

Just adding the input to the workflow isn't enough. My action only understands the inputs listed in its own action.yaml, so I had to add greeting there as well:

```yaml
  greeting:
    description: type of greeting
    required: true
    default: Hello
```

and then actually use it in index.js instead of the hardcoded Hello:

```js
const nameToGreet = core.getInput("who-to-greet");
const typeOfGreeting = core.getInput("greeting");
console.log(`${typeOfGreeting}, ${nameToGreet}`);
```

Because I changed index.js I had to run ncc build index.js again and commit the new dist/index.js, otherwise GitHub would still be running the old code that always said Hello.

I typed in Assalamu alaykum and here's what it printed:

![Manual greeting run printing Assalamu alaykum, Rajea](custom-greeting.png)

### The warning in the screenshot

You can see a warning at the top saying Unexpected input(s) 'greeting', valid inputs are ['who-to-greet', 'type-of-greeting']. That's because at first I called the input type-of-greeting in action.yaml but greeting in the workflow and in index.js. It still printed the right thing, but the names didn't match so GitHub complained. And the default in action.yaml was never being used, so my other two workflows (which don't pass a greeting) would have printed ", Rajea" with nothing in front.

I renamed it to greeting in action.yaml so all three places match. The name has to be exactly the same in the workflow's with:, in action.yaml and in core.getInput().

I set the default in action.yaml to Hello so my other two workflows still say Hello, Rajea and Hello, Wonderful World without me having to change them. The manual workflow still starts with Hi because it has its own default.

## Why there's a dist folder

My index.js uses the @actions/core package but GitHub doesn't install packages for you. So before pushing I run this on my mac:

```
ncc build index.js
```

It bundles my code and the package into one file at dist/index.js. That's the file GitHub actually runs.

If I change index.js I need to rebuild and commit dist/index.js again, otherwise GitHub just runs the old version. If I only change the yaml files I don't need to rebuild.
