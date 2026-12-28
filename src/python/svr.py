from sklearn.compose import TransformedTargetRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR


def make_svr():
    return TransformedTargetRegressor(
        regressor=Pipeline([('scaler', StandardScaler()), ('svr', SVR(**settings))]),
        transformer=StandardScaler())


def fit_model(rows):
    return make_svr().fit(X.iloc[rows].to_numpy(), y[rows])


def predict(model, rows):
    return model.predict(X.iloc[rows].to_numpy()), None


def learned(model, rows):
    support = model.regressor_['svr'].support_
    width = settings['epsilon'] * model.transformer_.scale_[0]
    info = dict(rows=len(rows), features=list(X.columns), nodes=[], importance=[],
                supportCount=len(support), tube=float(width))
    print('서포트 벡터 수', len(support), '허용 오차', width)
    # chart
    # rbf
    scaled = model.regressor_['scaler'].transform(X.iloc[rows].to_numpy())
    info['effectiveGamma'] = float(1 / (scaled.shape[1] * scaled.var())
                                       if settings['gamma'] == 'scale' else settings['gamma'])
    # end rbf
    axis = X.columns.get_loc('bmi') if dataset == 'diabetes' else 0
    values = X.iloc[rows, axis].to_numpy()
    plot = model if X.shape[1] == 1 else make_svr().fit(values[:, None], y[rows])
    grid = np.linspace(values.min(), values.max(), 121)
    info['axis'] = int(axis)
    info['curve'] = np.column_stack((grid, plot.predict(grid[:, None]))).tolist()
    points = np.column_stack((values, y[rows]))
    info['points'] = points.tolist()
    if len(rows) <= 500:
        info['vectors'] = points[plot.regressor_['svr'].support_].tolist()
    # end chart
    return info
