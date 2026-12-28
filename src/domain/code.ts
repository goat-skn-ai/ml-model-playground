import voting from '../python/voting.py?raw'
import bagging from '../python/bagging.py?raw'
import comparisons from '../python/comparisons.py?raw'
import ensemble from '../python/ensemble.py?raw'
import stages from '../python/stages.py?raw'
import logistic from '../python/logistic.py?raw'
import svr from '../python/svr.py?raw'
import svc from '../python/svc.py?raw'
import regtree from '../python/regtree.py?raw'
import poly from '../python/poly.py?raw'
import neighbors from '../python/neighbors.py?raw'
import linear from '../python/linear.py?raw'
import regressionCode from '../python/regression.py?raw'
import { data, positive, regression } from './data'
import tree from '../python/tree.py?raw'
import titanic from '../python/titanic.py?raw'
import evaluate from '../python/evaluate.py?raw'
import { normalize, models, type Config } from './model'
const csv = (name: string) => `table = pd.read_csv('${name}.csv')
X = table.iloc[:, :-1]
y = table.iloc[:, -1].to_numpy()`
const sources = {
  penguins: csv('penguins'),
  diabetes: `from sklearn.datasets import load_diabetes
X, y = load_diabetes(as_frame=True, return_X_y=True)
y = y.to_numpy()`,
  cancer: `from sklearn.datasets import load_breast_cancer
X, y = load_breast_cancer(as_frame=True, return_X_y=True)
y = y.to_numpy()`,
  iris: `from sklearn.datasets import load_iris

X, y = load_iris(as_frame=True, return_X_y=True)
y = y.to_numpy()


def make_processor():
    return None`,
  moons: `from sklearn.datasets import make_moons

points, y = make_moons(n_samples=2000, noise=0.25, random_state=42)
X = pd.DataFrame(points, columns=['x', 'y'])


def make_processor():
    return None`,
  titanic,
}
export function inputSource(c: Config) {
  const source = sources[c.dataset].trim()
  return (c.model === 'logistic' || c.model === 'voting') && c.dataset === 'titanic'
    ? source.replace(
        "SimpleImputer(strategy='median')",
        "make_pipeline(SimpleImputer(strategy='median'), StandardScaler())",
      )
    : source
}
const test = 'result = evaluate([(pool, test)])'
function split(c: Config) {
  if (c.method === 'test') return test
  if (c.method === 'validation')
    return `train, valid = train_test_split(pool, test_size=0.25, random_state=42,
                                stratify=${regression(c.dataset) ? 'None' : 'y[pool]'})
result = evaluate([(train, valid)])`
  return `cv = ${c.method === 'stratified' ? 'StratifiedKFold' : 'KFold'}(n_splits=${c.folds}, shuffle=True, random_state=42)
splits = [(pool[a], pool[b]) for a, b in cv.split(pool, y[pool])]
result = evaluate(splits, refit=True)`
}
const implementations = {
  voting,
  bagging,
  tree,
  neighbors,
  linear,
  logistic,
  svr,
  svc,
  regtree,
  poly,
  forest: ensemble,
  boost: ensemble,
}
export function code(input: Config, phase: 'run' | 'final' | 'both' = 'run', charts = false) {
  const c = normalize(input)
  const view = models[c.model].view,
    reg = regression(c.dataset)
  const columns =
    view === 'linear'
      ? c.columns.map((i) => data[c.dataset].keys[i])
      : (view === 'neighbors' || view === 'regtree' || view === 'svr') && c.dataset === 'penguins'
        ? ['flipper_length_mm']
        : null
  const main = phase === 'final' ? test : split(c)
  const last = phase === 'both' && c.method !== 'test' ? '\n\n# 마지막 평가\nfinal_' + test : ''
  const boosting = view === 'boost' && charts
  const algorithm =
    (view === 'forest' ? 'RandomForest' : 'GradientBoosting') + (reg ? 'Regressor' : 'Classifier')
  const vote = view === 'voting',
    hard = vote && c.voting === 'hard',
    bag = view === 'bagging'
  const more = {
    voting: `voting = '${c.voting}'
members = ${JSON.stringify(c.members)}`,
    bagging: `members = ['single']
depth = ${c.max_depth ?? 'None'}
settings = dict(n_estimators=${c.n_estimators}, max_samples=${c.max_samples.toFixed(1)})`,
    logistic: `settings = dict(C=${c.C}, max_iter=${c.max_iter})`,
    poly: `degree = ${c.degree}`,
    regtree: `settings = dict(max_depth=${c.max_depth}, min_samples_leaf=${c.min_samples_leaf})`,
    svr: `settings = dict(kernel='${c.kernel}', C=${c.C}, epsilon=${c.epsilon}${c.kernel === 'linear' ? '' : ', gamma=' + (c.gamma === 'scale' ? "'scale'" : c.gamma)})`,
    svc: `settings = dict(kernel='${c.kernel}', C=${c.C}${c.kernel === 'linear' ? '' : ', gamma=' + (c.gamma === 'scale' ? "'scale'" : c.gamma)})`,
    forest: `settings = dict(n_estimators=${c.n_estimators}, max_depth=${c.max_depth}, n_jobs=1,
                max_features=${c.max_features === 'all' ? 'None' : "'" + c.max_features + "'"}, oob_score=True)`,
    boost: `settings = dict(n_estimators=${c.n_estimators}, max_depth=${c.max_depth}, learning_rate=${c.learning_rate})`,
    tree: '',
    neighbors: '',
    linear: '',
  }
  let evaluation = (reg ? regressionCode : evaluate)
    .replace(
      '    for train, check in splits:',
      boosting ? '    stages = []\n    for train, check in splits:' : '    for train, check in splits:',
    )
    .replace(
      '        fitted = fit_model(train)',
      boosting
        ? '        fitted = fit_model(train)\n        stages.append([stage_scores(fitted, train), stage_scores(fitted, check)])'
        : '        fitted = fit_model(train)',
    )
    .replace(
      '    return result',
      boosting
        ? "    result['tree']['stages'] = np.mean(stages, axis=0).tolist()\n    return result"
        : '    return result',
    )
  if (vote || bag) {
    evaluation =
      comparisons +
      '\n' +
      evaluation
        .replace(
          '    for train, check in splits:',
          '    parts, details = [], []\n    for train, check in splits:',
        )
        .replace(
          '        train_scores.append(score(y[train], *predict(fitted, train)))\n        pred, prob = predict(fitted, check)',
          `        train_pred, train_prob, train_members, history = predict(fitted, train)
        train_scores.append(score(y[train], train_pred, train_prob))
        pred, prob, check_members, records = predict(fitted, check${vote ? ', details=True' : ''})
        parts.append((train, check, train_members, check_members, pred))
        ${vote ? 'details.extend(records)' : 'details.append([history, records])'}`,
        )
        .replace(
          '    return result',
          `    tree['comparisons'] = compare_models(parts)
    ${vote ? "tree['votes'] = details" : "tree['stages'] = np.mean(details, axis=0).tolist()"}
    return result`,
        )
    if (hard)
      evaluation = evaluation
        .replace(/,\n +auc=roc_auc_score.*None\)/, ')')
        .replace(/        if binary:\n +probabilities.extend.*\n/, '')
        .replace(/    if binary:\n        fpr,[\s\S]*?tolist\(\)\n/, '')
        .replace(/dummy_prob = .*/, 'dummy_prob = None')
  }
  const implementation = (implementations[view] + (boosting ? '\n' + stages : ''))
    .replace(
      "make_processor() if dataset == 'titanic' else StandardScaler()",
      c.dataset === 'titanic' ? 'make_processor()' : 'StandardScaler()',
    )
    .replace('MEAN_PROBABILITY', hard ? 'None' : 'model.predict_proba(values)')
    .replace('DETAIL_MEAN', hard ? 'probs.mean(axis=0)' : 'probability')
    .replace(/ *# regression\n([\s\S]*?) *# end regression\n/g, reg ? '$1' : '')
    .replace(/ *# rbf\n([\s\S]*?) *# end rbf\n/g, c.kernel === 'rbf' ? '$1' : '')
    .replace('Estimator(', algorithm + '(')
    .replace(/ *# classification\n([\s\S]*?) *# end classification\n/g, reg ? '' : '$1')
    .replace(
      'KNeighborsClassifier, KNeighborsRegressor',
      reg ? 'KNeighborsRegressor' : 'KNeighborsClassifier',
    )
    .replace(
      'KNeighborsRegressor if regression else KNeighborsClassifier',
      reg ? 'KNeighborsRegressor' : 'KNeighborsClassifier',
    )
  const source = `import numpy as np
${vote || ['titanic', 'penguins', 'moons'].includes(c.dataset) ? 'import pandas as pd' : ''}
import sklearn
${
  reg
    ? ''
    : `from sklearn.dummy import DummyClassifier
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_recall_fscore_support, precision_score,
                             recall_score${hard ? '' : ', roc_auc_score, roc_curve'})`
}
from sklearn.model_selection import ${main.includes('StratifiedKFold') ? 'StratifiedKFold, ' : main.includes('KFold') ? 'KFold, ' : ''}train_test_split
${view === 'tree' ? 'from sklearn.tree import DecisionTreeClassifier' : ''}

${view === 'forest' || view === 'boost' ? 'from sklearn.ensemble import ' + algorithm : ''}
dataset = '${c.dataset}'
${more[view]}
${
  view === 'tree'
    ? `settings = dict(max_depth=${c.max_depth ?? 'None'}, min_samples_split=${c.min_samples_split},
                min_samples_leaf=${c.min_samples_leaf}, criterion='${c.criterion}')`
    : view === 'neighbors'
      ? `k = ${c.k}
scale = ${c.scale ? 'True' : 'False'}`
      : ''
}
${
  reg
    ? ''
    : `positive = ${positive(c.dataset)}
${vote || view === 'svc' ? '' : 'threshold = ' + c.threshold}`
}

${inputSource(c)}
${!['iris', 'moons', 'titanic'].includes(c.dataset) && ['logistic', 'forest', 'boost', 'bagging'].includes(view) ? 'def make_processor():\n    return None' : ''}


${columns ? 'X = X[' + JSON.stringify(columns) + ']' : ''}
${implementation.trim()}


${evaluation.trim()}


${main}${last}
`
  const imports = new Set<string>()
  const body = source
    .replace(/^[ ]*# chart\n([\s\S]*?)^[ ]*# end chart\n/gm, charts ? '$1' : '')
    .replace(/^(?:import |from )[^\n(]*(?:\([^)]*\))?$/gm, (line) => {
      imports.add(line)
      return ''
    })
  return [...imports].join('\n') + '\n\n' + body.trim().replace(/\n{4,}/g, '\n\n\n') + '\n'
}
