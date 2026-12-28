import { inputSource } from './code'
import { regression } from './data'
import { models, normalize } from './model'
import { fields, param, plan, type Search, type Value } from './search'
const literal = (v: Value) =>
  v === null || v === 'all' ? 'None' : typeof v === 'string' ? "'" + v + "'" : String(v)
export function searchCode(s: Search, live = false) {
  const c = normalize(s.base)
  const { error, groups, fits } = plan({ ...s, base: c })
  if (error) throw Error(error)
  const view = models[c.model].view,
    reg = regression(c.dataset),
    log = view === 'logistic'
  const kind = reg ? 'Regressor' : 'Classifier'
  const [module, model] = {
    voting: [],
    bagging: ['ensemble', 'BaggingClassifier'],
    tree: ['tree', 'DecisionTreeClassifier'],
    regtree: ['tree', 'DecisionTreeRegressor'],
    forest: ['ensemble', 'RandomForest' + kind],
    boost: ['ensemble', 'GradientBoosting' + kind],
    neighbors: ['neighbors', 'KNeighbors' + kind],
    logistic: ['linear_model', 'LogisticRegression'],
    svr: ['svm', 'SVR'],
    svc: ['svm', 'SVC'],
    linear: [],
    poly: [],
  }[view]
  const args = fields(c, s.folds)
    .filter((f) => f.key !== 'gamma' || c.kernel === 'rbf')
    .map((f) =>
      f.key === 'max_samples'
        ? 'max_samples=' + c.max_samples.toFixed(1)
        : view === 'bagging' && f.key === 'max_depth'
          ? 'estimator=DecisionTreeClassifier(max_depth=' + literal(c.max_depth) + ')'
          : param(f.key) + '=' + literal(c[f.key] as Value),
    )
  if (log) args.push('max_iter=' + c.max_iter)
  else if (view !== 'neighbors' && view !== 'svr') args.push('random_state=42')
  const titanic = c.dataset === 'titanic'
  const scale = log || view === 'svc' || (view === 'neighbors' && c.scale)
  const dataset = inputSource(c).replace(/\n+def make_processor\(\):\n    return None/, '')
  const fold = reg ? 'KFold' : 'StratifiedKFold',
    metric = reg ? 'r2' : 'accuracy'
  const method = s.random ? 'RandomizedSearchCV' : 'GridSearchCV',
    grid = s.random ? 'param_distributions' : 'param_grid'
  const dicts = groups.map(
    (g) =>
      '{\n' +
      Object.entries(g)
        .map(
          ([k, vs]) =>
            (view === 'svr' ? "    '" : "    'model__") +
            param(k, c) +
            "': [" +
            vs.map((v) => (k === 'max_samples' ? Number(v).toFixed(1) : literal(v))).join(', ') +
            '],',
        )
        .join('\n') +
      '\n}',
  )
  const candidates =
    view === 'svc' || view === 'svr'
      ? '[\n    ' + dicts.join(',\n').replaceAll('\n', '\n    ') + '\n]'
      : dicts[0]
  const scoring = live ? 'progress' : "'" + metric + "'"
  const fit = `search.fit(X_train, y_train)
print(search.best_params_)
print(search.best_score_)
table = pd.DataFrame(search.cv_results_)
print(table[['params', 'mean_test_score', 'std_test_score', 'rank_test_score']])

before = cross_val_score(estimator, X_train, y_train, cv=cv,
                         scoring=${scoring}, error_score='raise')
print('찾기 전 설정', before, before.mean())`
  return `import pandas as pd
${view === 'bagging' ? 'from sklearn.tree import DecisionTreeClassifier\n' : ''}from sklearn.${module} import ${model}
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split, ${fold}, ${method}, cross_val_score
${view === 'svr' ? 'from sklearn.compose import TransformedTargetRegressor\nfrom sklearn.preprocessing import StandardScaler' : scale ? 'from sklearn.preprocessing import StandardScaler' : ''}
${log ? 'import warnings\nfrom sklearn.exceptions import ConvergenceWarning' : ''}
${
  live
    ? `from js import postMessage
from pyodide.ffi import to_js
from js import Object
from sklearn.metrics import get_scorer

score = get_scorer('${metric}')
completed = 0

def progress(estimator, inputs, actual):
    global completed
    value = score(estimator, inputs, actual)
    if completed >= ${fits}:
        return value
    completed += 1${
      log
        ? `
    if completed == ${fits}:
        global candidate_failures
        candidate_failures = sum(issubclass(w.category, ConvergenceWarning) for w in notices)`
        : ''
    }
    postMessage(to_js(dict(type='tick', count=completed), dict_converter=Object.fromEntries))
    return value
`
    : ''
}
${dataset}
${c.dataset === 'penguins' ? "X = X[['flipper_length_mm']]" : ''}
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42${reg ? '' : ', stratify=y'}
)

${
  view === 'svr'
    ? `settings = dict(${args.join(', ')})
estimator = TransformedTargetRegressor(
    regressor=Pipeline([('scaler', StandardScaler()), ('svr', SVR(**settings))]),
    transformer=StandardScaler())`
    : `estimator = Pipeline([
${titanic ? "    ('processor', make_processor()),\n" : scale ? "    ('scaler', StandardScaler()),\n" : ''}    ('model', ${model}(${args.join(', ')})),
])`
}
cv = ${fold}(n_splits=${s.folds}, shuffle=True, random_state=42)
${grid} = ${candidates}
search = ${method}(
    estimator=estimator,
    ${grid}=${grid},${s.random ? '\n    n_iter=' + s.iterations + ', random_state=42,' : ''}
    scoring=${scoring},
    cv=cv,
    refit=True,
    error_score='raise',
)

${
  log
    ? `with warnings.catch_warnings(record=True) as notices:
    # scikit-learn 1.10부터 나오는 C 이름 변경 안내만 끕니다.
    warnings.filterwarnings('ignore', message="'C' was deprecated", category=FutureWarning)
    warnings.simplefilter('always', ConvergenceWarning)
    ${fit.replaceAll('\n', '\n    ')}
failed = 0
for notice in notices:
    if issubclass(notice.category, ConvergenceWarning):
        failed += 1
    else:
        warnings.showwarning(notice.message, notice.category, notice.filename, notice.lineno)
if failed:
    print('최대 반복 횟수에 닿은 학습', failed, '번')`
    : fit
}
${
  live
    ? `
def summary(scores):
    return dict(scores=scores.tolist(), mean=float(scores.mean()), sd=float(scores.std()))

def settings(params):
    ${
      view === 'svr'
        ? "return {k.removeprefix('regressor__svr__'): v for k, v in params.items()}"
        : `return {('k' if k == 'model__n_neighbors' else ${view === 'bagging' ? "'max_depth' if k == 'model__estimator__max_depth' else " : ''}k[7:]):
            ('all' if k == 'model__max_features' and v is None else v)
            for k, v in params.items()}`
    }

rows = []
for i, params in enumerate(search.cv_results_['params']):
    values = table.loc[i, [f'split{j}_test_score' for j in range(cv.n_splits)]].to_numpy(dtype=float)
    rows.append(dict(params=settings(params), **summary(values)))
means = [round(r['mean'], 9) for r in rows]
for row, mean in zip(rows, means):
    row['rank'] = 1 + sum(m > mean for m in means)
result = dict(rows=rows, best=int(search.best_index_), failed=${log ? 'candidate_failures' : '0'}, before=summary(before))`
    : `
# 조합을 다 정한 뒤 마지막에 한 번만 실행합니다.
# print(search.best_estimator_.score(X_test, y_test))`
}
`
}
