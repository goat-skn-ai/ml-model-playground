from sklearn.linear_model import LinearRegression


def fit_model(rows):
    return LinearRegression(n_jobs=1).fit(X.iloc[rows].to_numpy(), y[rows])


def predict_values(fitted, inputs):
    return fitted.predict(inputs), None


def predict(fitted, rows):
    return predict_values(fitted, X.iloc[rows].to_numpy())


def learned(fitted, rows):
    info = dict(rows=len(rows), features=list(X.columns), nodes=[],
                importance=fitted.coef_.tolist(), intercept=float(fitted.intercept_))
    print('계수', dict(zip(X.columns, info['importance'])), '절편', info['intercept'])
    # chart
    if dataset == 'penguins' and list(X.columns) == ['flipper_length_mm']:
        add_line(info, fitted, rows)
    # end chart
    return info
