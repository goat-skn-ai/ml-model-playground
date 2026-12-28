from sklearn.dummy import DummyRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

pool, test = train_test_split(np.arange(len(y)), test_size=0.2, random_state=42)


# chart
def add_line(info, fitted, rows):
    length = np.linspace(165, 240, 751)
    values, _ = predict_values(fitted, length[:, None])
    info['curve'] = np.column_stack((length, values)).tolist()
    info['points'] = np.column_stack((X.iloc[rows], y[rows])).tolist()


# end chart
def score(actual, predicted):
    mse = mean_squared_error(actual, predicted)
    return dict(r2=r2_score(actual, predicted), mae=mean_absolute_error(actual, predicted),
                mse=mse, rmse=float(np.sqrt(mse)))


def average(values, operation=np.mean):
    return {key: float(operation([s[key] for s in values])) for key in values[0]}


def evaluate(splits, refit=False):
    train_scores, scores, dummy_scores, folds = [], [], [], []
    # chart
    pairs = []
    # end chart
    for train, check in splits:
        fitted = fit_model(train)
        train_scores.append(score(y[train], predict(fitted, train)[0]))
        pred, _ = predict(fitted, check)
        scores.append(score(y[check], pred))
        dummy = DummyRegressor(strategy='mean').fit(X.iloc[train], y[train])
        dummy_scores.append(score(y[check], dummy.predict(X.iloc[check])))
        # chart
        pairs.extend(np.column_stack((y[check], pred)).tolist())
        # end chart
        folds.append(dict(score=scores[-1], train=len(train), counts=[]))
    if refit:
        train = pool
        fitted = fit_model(pool)
    result = dict(train=average(train_scores), score=average(scores),
                  dummy=average(dummy_scores), sd=average(scores, np.std),
                  folds=folds,
                  # chart
                  pairs=pairs,
                  # end chart
                  matrix=[], roc=[], byClass=[],
                  tree=learned(fitted, train), version=sklearn.__version__)
    for key in ('train', 'score', 'dummy', 'sd'):
        print(key, {k: round(v, 4) for k, v in result[key].items()})
    if refit:
        print('겹별 점수', scores)
    return result
